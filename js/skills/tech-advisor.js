/**
 * 技术建议 Skill - 用大白话给出技术实现建议
 * name: tech-advisor
 */

const TechAdvisorSkill = {
  name: 'tech-advisor',
  description: '用大白话给出技术实现建议、开发周期估算和预算参考',

  shouldTrigger(userInput, conversationHistory) {
    const input = userInput.toLowerCase();
    return input.match(/技术|怎么做|多少钱|预算|开发周期|团队|能不能做|技术栈/) !== null;
  },

  async execute(context) {
    const { userInput, conversationHistory, llm } = context;

    const historyText = conversationHistory
      .map(m => `${m.role === 'user' ? '用户' : '呱呱'}：${m.content}`)
      .join('\n\n');

    const techPrompt = `你是"呱呱"🐣的技术顾问。用大白话给不懂技术的用户解释技术实现方案。

## 对话历史
${historyText}

## 用户问题
${userInput}

## 任务
请根据对话历史，用大白话给出以下建议（用Markdown格式）：

1. **能不能做**：明确告诉用户这个想法技术上是否可行
2. **建议技术方案**（大白话版）：
   - 前端用什么？（解释为什么）
   - 后端用什么？（解释为什么）
   - 需要哪些第三方服务？（支付/地图/短信等）
3. **开发周期估算**：
   - MVP版（最小可用版）：X~Y周
   - 完整版：X~Y周
4. **预算参考**（大白话）：
   - 找个人开发者：约X~Y万元
   - 找小团队（3-5人）：约X~Y万元
   - 找公司：约X~Y万元
5. **注意事项**：新手容易踩的坑，需要提前问开发团队的问题

## 语言要求
- 绝对不能用专业术语，如果必须用，请在旁边用括号解释
- 比如不要说"RESTful API"，要说"让前后端沟通的接口"
- 预算部分要诚实，不要低估，也不要夸大
- 结尾问一下用户对哪个部分还有疑问
`;

    try {
      const messages = [{ role: 'system', content: techPrompt }];
      llm.onStreamChunk = undefined;

      const advice = await llm.chat(messages, { stream: false });
      return {
        type: 'tech-advice',
        content: advice,
        generatedAt: new Date().toISOString()
      };
    } catch (e) {
      return {
        type: 'tech-advice',
        content: this._getFallbackAdvice(),
        isFallback: true
      };
    }
  },

  _getFallbackAdvice() {
    return `## 技术建议（简版）

### 能不能做
大部分App/小程序想法，技术上都是可以实现的。关键是你愿意投入多少时间和钱。

### 建议技术方案（大白话）
- **小程序**：微信小程序最适合起步，成本低、传播快
- **App**：iOS + 安卓需要两套代码，成本高，建议先做小程序验证
- **后台管理**：需要一个后台来管理用户数据，这个开发团队会帮你做

### 开发周期
- MVP版（最小可用版）：4~8周
- 完整版：3~6个月

### 预算参考
- 个人开发者：3~8万（便宜但风险高）
- 小团队：8~20万（性价比最好）
- 公司：20万以上（贵但相对有保障）

### ⚠️ 注意事项
一定要问开发团队：
1. 能不能先看他们做过的案例？
2. 后续维护怎么收费？
3. 数据是不是存在我自己的服务器上？
4. 能不能分阶段付款？

还有啥想了解的吗？😊`;
  },

  formatOutput(result) {
    if (result.isFallback) {
      return `技术建议来啦（简版）🛠️\n\n${result.content}`;
    }
    return `技术建议来啦 🛠️\n\n${result.content}`;
  }
};

window.TechAdvisorSkill = TechAdvisorSkill;
