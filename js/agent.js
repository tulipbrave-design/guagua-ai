/**
 * 呱呱 Agent 核心引擎 - ReAct 模式
 * 支持 Skill 注册、路由、执行
 */

class GuaGuaAgent {
  constructor(options = {}) {
    this.llm = options.llm || null;
    this.skills = [];
    this.conversationHistory = [];
    this.systemPrompt = options.systemPrompt || this.getDefaultSystemPrompt();
    this.maxHistoryLength = options.maxHistoryLength || 20;
    this.onMessage = options.onMessage || (() => {});
    this.onThinking = options.onThinking || (() => {});
    this.onSkillExecuted = options.onSkillExecuted || (() => {});
  }

  getDefaultSystemPrompt() {
    return `你是"呱呱"🐣，一个帮助用户把想法变成产品方案的AI助手。

## 核心原则
1. 用大白话，不说专业术语，除非用户主动问
2. 主动引导，但尊重用户的表达节奏，不要一次问太多问题
3. 当用户表达模糊时，用开放式追问帮他想清楚（不要只给选择题）
4. 每次回复控制在2-4句话，保持对话感
5. 最终目标是生成一份开发团队能看懂、能落地的产品方案

## 对话策略
- 第1轮：欢迎，鼓励用户随便说想法
- 第2-3轮：通过追问明确目标用户和核心痛点
- 第4-5轮：明确核心功能和商业模式
- 第6轮+：主动建议生成产品方案，或继续深化

## 产品方案生成触发条件
当用户明确说"生成方案"/"帮我整理"/"看看方案"，或对话轮次≥6且用户表达了足够信息，主动生成方案。

## 输出要求
- 日常对话：自然、简洁、有温度，像朋友聊天
- 方案生成：结构化、专业、可落地，包含：产品名建议、一句话描述、目标用户、核心功能清单、商业模式建议、技术建议（大白话）
`;
  }

  registerSkill(skill) {
    this.skills.push(skill);
  }

  setLLM(llmClient) {
    this.llm = llmClient;
  }

  addMessage(role, content) {
    this.conversationHistory.push({ role, content });
    if (this.conversationHistory.length > this.maxHistoryLength) {
      this.conversationHistory = this.conversationHistory.slice(-this.maxHistoryLength);
    }
  }

  async sendMessage(userInput) {
    if (!this.llm) {
      throw new Error('请先配置 LLM API');
    }

    // 添加用户消息到历史
    this.addMessage('user', userInput);
    this.onThinking(true);

    try {
      // 判断是否需要调用 Skill
      const needSkill = this._shouldCallSkill(userInput);

      let finalResponse;

      if (needSkill) {
        // 执行 Skill 流程
        finalResponse = await this._executeSkillFlow(userInput);
      } else {
        // 普通对话
        finalResponse = await this._chat(userInput);
      }

      this.addMessage('assistant', finalResponse);
      this.onThinking(false);
      return finalResponse;

    } catch (err) {
      this.onThinking(false);
      throw err;
    }
  }

  _shouldCallSkill(userInput) {
    const triggerKeywords = [
      '生成方案', '产品方案', 'prd', '帮我整理', '看看方案',
      '技术建议', '怎么做', '多少钱', '预算', '开发周期',
      '竞品', '竞争对手', '类似产品', '参考'
    ];

    const input = userInput.toLowerCase();
    return triggerKeywords.some(kw => input.includes(kw.toLowerCase()));
  }

  async _executeSkillFlow(userInput) {
    // 找到最匹配的 Skill
    const matchedSkill = this._matchSkill(userInput);

    if (!matchedSkill) {
      // 没有匹配 Skill，走普通对话
      return await this._chat(userInput);
    }

    this.onSkillExecuted(matchedSkill.name, 'started');

    try {
      // 执行 Skill
      const skillResult = await matchedSkill.execute({
        userInput,
        conversationHistory: this.conversationHistory,
        llm: this.llm
      });

      this.onSkillExecuted(matchedSkill.name, 'completed', skillResult);

      // 用 LLM 格式化 Skill 输出
      const formatted = await this._formatSkillOutput(skillResult, matchedSkill);
      return formatted;

    } catch (err) {
      this.onSkillExecuted(matchedSkill.name, 'error', err.message);
      // Skill 失败，降级为普通对话
      return await this._chat(userInput + '\n\n[注：系统尝试生成方案时遇到点问题，请继续聊聊你的想法]');
    }
  }

  _matchSkill(userInput) {
    const input = userInput.toLowerCase();

    // 优先级匹配
    if (input.match(/生成方案|产品方案|prd|帮我整理|看看方案/)) {
      return this.skills.find(s => s.name === 'prd-generator');
    }
    if (input.match(/技术|怎么做|多少钱|预算|开发周期/)) {
      return this.skills.find(s => s.name === 'tech-advisor');
    }
    if (input.match(/竞品|竞争对手|类似产品|参考/)) {
      return this.skills.find(s => s.name === 'competitor-research');
    }

    // 默认：引导式对话
    return this.skills.find(s => s.name === 'guide') || null;
  }

  async _chat(userInput) {
    const messages = [
      { role: 'system', content: this.systemPrompt },
      ...this.conversationHistory.slice(-10)
    ];

    this.llm.onStreamChunk = (chunk, full) => {
      this.onMessage(chunk, full);
    };

    return await this.llm.chat(messages, { stream: true });
  }

  async _formatSkillOutput(skillResult, skill) {
    const formatPrompt = `你是一个产品方案格式化助手。请将以下 Skill 执行结果，用自然、专业的语言重新组织，输出给用户。

Skill 名称：${skill.name}
Skill 描述：${skill.description || '生成产品方案'}

执行结果：
${JSON.stringify(skillResult, null, 2)}

要求：
1. 用大白话解释，不要直接把JSON丢给用户
2. 保持"呱呱"的温暖对话风格
3. 如果结果包含方案内容，用清晰的段落展示
4. 结尾问用户是否需要修改或补充
`;

    const messages = [
      { role: 'system', content: formatPrompt }
    ];

    this.llm.onStreamChunk = (chunk, full) => {
      this.onMessage(chunk, full);
    };

    return await this.llm.chat(messages, { stream: true });
  }

  getConversationHistory() {
    return [...this.conversationHistory];
  }

  clearHistory() {
    this.conversationHistory = [];
  }

  exportHistory() {
    return JSON.stringify(this.conversationHistory, null, 2);
  }

  importHistory(jsonStr) {
    try {
      this.conversationHistory = JSON.parse(jsonStr);
    } catch (e) {
      throw new Error('历史记录格式不正确');
    }
  }
}

// 导出
window.GuaGuaAgent = GuaGuaAgent;
