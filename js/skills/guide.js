/**
 * 引导 Skill - 帮用户把模糊想法想清楚
 * name: guide
 */

const GuideSkill = {
  name: 'guide',
  description: '引导用户深入思考，把模糊的想法结构化，明确目标用户、核心痛点、功能需求',

  triggerPhrases: [
    '不知道', '随便', '可能', '也许', '想法', '想做', '做一个'
  ],

  /**
   * 判断是否需要触发此 Skill
   */
  shouldTrigger(userInput, conversationHistory) {
    const input = userInput.toLowerCase();

    // 如果用户输入很短且模糊，触发引导
    if (userInput.length < 20) {
      return this.triggerPhrases.some(p => input.includes(p));
    }

    // 如果对话历史中还没有明确的目标用户，触发引导
    const historyText = conversationHistory.map(m => m.content).join(' ');
    const hasTargetUser = historyText.match(/用户|给别人用|谁用|上班族|学生|宝妈|企业/);
    if (!hasTargetUser && conversationHistory.length >= 2) {
      return true;
    }

    return false;
  },

  /**
   * 执行引导逻辑
   */
  async execute(context) {
    const { userInput, conversationHistory, llm } = context;

    const guidePrompt = `你是"呱呱"🐣的产品引导助手。用户有一个产品想法，但可能还比较模糊。

用户最新输入：${userInput}

对话历史：
${conversationHistory.slice(-6).map(m => `${m.role}: ${m.content}`).join('\n')}

你的任务是：
1. 用1-2句话回应用户
2. 自然地追问一个关键问题，帮用户想得更清楚
3. 问题要开放式，不要只给选择题
4. 语气要像朋友聊天，不要像面试官

追问方向参考（根据已有信息选择最缺的一块）：
- 如果还不知道目标用户 → 问"这个东西主要是给谁用的呀？"
- 如果还不知道痛点 → 问"他们现在遇到的最大麻烦是什么？"
- 如果还不知道核心功能 → 问"如果只能做一件事，你最希望它能干什么？"
- 如果还不知道商业模式 → 问"你打算怎么让它赚钱？还是先做免费版？"

直接输出回复内容，不要加任何前缀。`;

    const messages = [{ role: 'system', content: guidePrompt }];

    if (llm.onStreamChunk) {
      llm.onStreamChunk = undefined; // 暂时移除全局 stream handler
    }

    try {
      // 使用非 stream 模式获取完整回复
      const reply = await llm.chat(messages, { stream: false });
      return {
        type: 'guide',
        reply,
        nextStep: this._detectNextStep(conversationHistory, userInput)
      };
    } catch (e) {
      // 降级：返回通用引导问题
      return {
        type: 'guide',
        reply: this._getFallbackQuestion(conversationHistory),
        nextStep: null
      };
    }
  },

  _detectNextStep(history, userInput) {
    const allText = [...history.map(m => m.content), userInput].join(' ');
    if (!allText.match(/用户|给别人用|谁用/)) return 'clarify_target_user';
    if (!allText.match(/痛点|麻烦|问题|困扰/)) return 'clarify_pain_point';
    if (!allText.match(/功能|能做|希望|可以/)) return 'clarify_core_feature';
    if (!allText.match(/赚钱|收费|免费|会员/)) return 'clarify_business_model';
    return 'ready_for_prd';
  },

  _getFallbackQuestion(history) {
    const fallbacks = [
      '能再多跟我说说吗？比如，这个东西是给谁用的呀？',
      '听起来挺有意思的！你觉得用户用上它之后，最大的变化会是什么？',
      '我有点好奇，你现在看到有人在做类似的事情吗？',
      '如果让你朋友用一句话介绍这个东西，你会怎么说？'
    ];
    const idx = history.length % fallbacks.length;
    return fallbacks[idx];
  },

  /**
   * 格式化输出给用户
   */
  formatOutput(result) {
    return result.reply;
  }
};

// 导出
window.GuideSkill = GuideSkill;
