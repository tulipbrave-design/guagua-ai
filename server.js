/**
 * 呱呱后端代理 - 超简单版本
 * 
 * 作用：把前端请求转发给 LLM API，Key 存在后端，用户看不到
 * 
 * 启动方式：
 *   cd /Users/tulipbrave/WorkBuddy/20260420163020/product_analysis/guagua-v1
 *   node server.js
 * 
 * 然后前端把 API 地址改成 http://localhost:3000/api/chat
 */

const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// ===== 在这里填你的 API Key =====
const API_KEYS = {
  deepseek: 'sk-8cdfb57648e1415f8628eb0844e21a27',  // ✅ 已填写
  openai: '',  // 可选
  zhipu: '',   // 可选
  qwen: '',    // 可选
  claude: '',   // 可选
};

// 健康检查
app.get('/', (req, res) => {
  res.json({ status: 'ok', name: '呱呱 API 代理' });
});

// 核心：聊天接口
app.post('/api/chat', async (req, res) => {
  const { provider = 'deepseek', model, messages, temperature = 0.7, max_tokens = 2000, stream = true } = req.body;

  const apiKey = API_KEYS[provider];
  if (!apiKey || apiKey.startsWith('YOUR_')) {
    return res.status(400).json({ error: '请先在 server.js 中填写 API Key' });
  }

  // 构建请求
  let apiUrl, headers, body;

  if (provider === 'claude') {
    apiUrl = 'https://api.anthropic.com/v1/messages';
    headers = {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json'
    };
    const systemMsg = messages.find(m => m.role === 'system');
    body = {
      model: model || 'claude-3-5-sonnet-20241022',
      system: systemMsg ? systemMsg.content : '',
      messages: messages.filter(m => m.role !== 'system'),
      temperature,
      max_tokens,
      stream
    };
  } else {
    // OpenAI 格式（DeepSeek、智谱、通义都兼容）
    const urlMap = {
      openai: 'https://api.openai.com/v1/chat/completions',
      deepseek: 'https://api.deepseek.com/v1/chat/completions',
      zhipu: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      qwen: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation'
    };
    apiUrl = urlMap[provider] || urlMap['openai'];
    headers = {
      'Authorization': `Bearer ${apiKey}`,
      'content-type': 'application/json'
    };
    body = {
      model: model || getDefaultModel(provider),
      messages,
      temperature,
      max_tokens,
      stream
    };
  }

  // 流式响应
  if (stream) {
    try {
      const upstream = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });

      if (!upstream.ok) {
        const err = await upstream.text();
        return res.status(upstream.status).json({ error: err });
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      upstream.body.pipe(res);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  } else {
    try {
      const upstream = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });
      const data = await upstream.json();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
});

function getDefaultModel(provider) {
  const defaults = {
    openai: 'gpt-4o',
    deepseek: 'deepseek-chat',
    zhipu: 'glm-4-flash',
    qwen: 'qwen-max'
  };
  return defaults[provider] || 'gpt-4o';
}

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ 呱呱 API 代理已启动：http://localhost:${PORT}`);
  console.log(`📝 记得在 server.js 里填写你的 API Key！`);
});
