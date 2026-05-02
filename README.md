# 呱呱 v1 - 把想法变成产品

> 一个 AI 驱动的产品孵化助手，帮不懂代码的人把想法变成可落地的产品方案。

## 功能特性

- 🐣 **极简对话界面** — 像微信聊天一样简单
- 🧠 **Agent + Skill 架构** — 可扩展的技能系统
- 🤖 **多模型支持** — OpenAI / Claude / 智谱GLM / 通义千问 / DeepSeek
- 📋 **方案生成** — 对话足够深入后，自动生成完整 PRD
- 💡 **技术建议** — 用大白话解释技术方案、预算、周期
- 💾 **本地存储** — 对话历史、API 配置均保存在浏览器本地

## 文件结构

```
guagua-v1/
├── index.html              # 主页面（聊天 + 方案展示）
├── js/
│   ├── llm.js              # LLM API 封装（多模型统一接口）
│   ├── agent.js            # Agent 核心引擎（ReAct 模式）
│   └── skills/
│       ├── guide.js        # 引导 Skill（帮用户想清楚）
│       ├── prd-generator.js # PRD 生成 Skill
│       └── tech-advisor.js # 技术建议 Skill
└── README.md
```

## 快速开始

### 1. 配置 API Key

打开 `index.html` 后，点右上角 ⚙️ 设置按钮，填入你的大模型 API Key：

| 模型 | 获取地址 |
|------|---------|
| OpenAI (推荐) | https://platform.openai.com/api-keys |
| Claude | https://console.anthropic.com/ |
| 智谱 GLM | https://open.bigmodel.cn/ |
| 通义千问 | https://dashscope.aliyun.com/ |
| DeepSeek | https://platform.deepseek.com/ |

> ⚠️ API Key 只保存在你的浏览器本地（localStorage），不会上传到任何服务器。

### 2. 开始对话

点"开始聊聊"，然后随便说你的想法，呱呱会引导你把想法想清楚。

### 3. 生成方案

对话进行 5-6 轮后，或直接说"帮我生成方案"，呱呱会输出完整产品方案。

## 技术架构

```
用户消息
   ↓
[index.html] 聊天界面
   ↓
[agent.js] Agent 引擎（ReAct 模式）
   ↓ 判断意图
[skills/*] 执行匹配的 Skill
   ↓
[llm.js] 调用大模型 API
   ↓
[index.html] 打字机效果展示回复
```

### Agent 工作流程

1. 接收用户消息，更新对话历史
2. LLM 理解意图，决定下一步动作
3. 如需调用 Skill，执行对应技能模块
4. 将结果交还给 LLM，生成最终回复
5. 打字机效果实时展示给用户

### Skill 扩展

每个 Skill 是独立 JS 模块，格式：

```javascript
const MySkill = {
  name: 'my-skill',
  description: '技能描述',
  shouldTrigger(userInput, conversationHistory) {
    // 判断是否应该触发
    return userInput.includes('关键词');
  },
  async execute(context) {
    // 执行逻辑
    return { type: 'xxx', content: '...' };
  },
  formatOutput(result) {
    // 格式化输出给用户
    return '回复内容';
  }
};
```

在 `index.html` 中注册新 Skill：

```javascript
agent.registerSkill(MySkill);
```

## 开发说明

### 本地运行

```bash
# 方法1：直接打开
open index.html

# 方法2：HTTP 服务器（解决 CORS 问题）
cd /Users/tulipbrave/WorkBuddy/20260420163020/product_analysis/guagua-v1
python3 -m http.server 8080
# 然后访问 http://localhost:8080
```

> ⚠️ 注意：某些浏览器直接打开 HTML 文件会限制 `fetch` 请求，
> 建议使用本地 HTTP 服务器运行。

### CORS 问题

如果调用 API 时遇到 CORS 错误，有以下解决方案：

1. **使用支持 CORS 的 API 代理**（推荐）
2. **使用浏览器插件临时关闭 CORS**（开发环境）
3. **部署到支持 HTTPS 的服务器**

## 下一版规划

- [ ] 解决 CORS，提供代理方案
- [ ] Demo 自动生成（接入 UI 生成 API）
- [ ] 方案 PDF 导出（真正生成 PDF 文件）
- [ ] Skill 市场（动态安装新技能）
- [ ] 云端保存（多设备同步方案历史）
- [ ] 多模态输入（图片 + 语音）

## 协议

MIT License — 随意使用、修改、分发。
