/**
 * PRD 生成 Skill - 生成完整产品方案
 * name: prd-generator
 */

const PRDGeneratorSkill = {
  name: 'prd-generator',
  description: '根据对话历史生成完整产品方案（PRD），包括产品定位、用户分析、功能清单、商业模式、技术建议',

  shouldTrigger(userInput, conversationHistory) {
    const input = userInput.toLowerCase();
    return input.match(/生成方案|产品方案|prd|帮我整理|看看方案|方案/) !== null;
  },

  async execute(context) {
    const { userInput, conversationHistory, llm } = context;

    // 从对话历史中提取关键信息
    const historyText = conversationHistory
      .map(m => `${m.role === 'user' ? '用户' : '呱呱'}：${m.content}`)
      .join('\n\n');

    const prdPrompt = `你是"呱呱"🐣的产品方案生成器。根据以下对话历史，生成一份完整、专业、可落地的产品方案。

## 对话历史
${historyText}

## 用户的最新请求
${userInput}

## 生成要求
请生成一份结构完整的产品方案，包含以下章节（用Markdown格式）：

1. **产品名称建议**（提供3个名字，附简短解释）
2. **一句话描述**（用大白话，15字以内）
3. **产品定位**（解决什么问题，为用户创造什么价值）
4. **目标用户画像**（具体的人群描述，不要泛泛而谈）
5. **核心功能清单**（分MVP版和完整版，MVP版不超过5个功能）
6. **核心业务流程**（用户从接触到持续使用的完整流程）
7. **商业模式建议**（如何赚钱，给出2-3种可选方案）
8. **技术实现建议**（用大白话解释需要哪些技术，预计开发周期和预算区间）
9. **竞品参考**（列出2-3个市场上类似的产品或功能，并说明差异化）
10. **下一步建议**（用户拿到这份方案后，应该做什么）

## 格式要求
- 用Markdown格式，清晰易读
- 专业但不生硬，保持"呱呱"的温暖风格
- 技术建议部分一定要用大白话，不要让用户看不懂
- 预算区间要给出低/中/高三个档位
`;

    try {
      const messages = [{ role: 'system', content: prdPrompt }];
      llm.onStreamChunk = undefined; // 使用非stream模式获取完整方案

      const prdContent = await llm.chat(messages, { stream: false });

      return {
        type: 'prd',
        title: this._extractTitle(prdContent),
        content: prdContent,
        generatedAt: new Date().toISOString()
      };
    } catch (e) {
      // 降级：返回简化版方案
      return {
        type: 'prd',
        title: '产品方案（简版）',
        content: this._generateFallbackPRD(conversationHistory),
        generatedAt: new Date().toISOString(),
        isFallback: true
      };
    }
  },

  _extractTitle(prdContent) {
    // 尝试从内容中提取产品名称
    const match = prdContent.match(/产品名称[：:]\s*(.+?)(?:\n|$)/);
    if (match) return match[1].trim();
    const match2 = prdContent.match(/#\s*(.+?)(?:\n|$)/);
    if (match2) return match2[1].trim();
    return '产品方案';
  },

  _generateFallbackPRD(history) {
    const userInputs = history
      .filter(m => m.role === 'user')
      .map(m => m.content)
      .join('\n');

    return `# 产品方案（简版）

> ⚠️ 方案生成遇到点问题，这是简版。建议重新生成完整版。

## 从你的想法中提取的要点

${userInputs}

## 建议

1. 再跟呱呱多聊几句，把想法说得更具体一些
2. 明确：给谁用？解决什么问题？核心功能是什么？
3. 然后重新生成方案
`;
  },

  formatOutput(result) {
    if (result.isFallback) {
      return `抱歉，方案生成遇到了一个小问题 😅\n\n${result.content}\n\n要不你再多跟我说几句，我再帮你生成一次？`;
    }

    return `好嘞！我已经帮你把想法整理成方案了 🎉\n\n以下是完整版产品方案：\n\n---\n\n${result.content}\n\n---\n\n这份方案你可以直接拿去跟开发团队沟通啦！还有什么想调整的吗？`;
  }
};

window.PRDGeneratorSkill = PRDGeneratorSkill;
