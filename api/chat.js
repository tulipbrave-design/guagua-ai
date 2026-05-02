/**
 * Vercel 无服务器函数 - 聊天接口
 * 部署后自动生成：https://你的域名.vercel.app/api/chat
 */

export default async function handler(req, res) {
  // 只接受 POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '只支持 POST 请求' });
  }

  const { provider = 'deepseek', model, messages, temperature = 0.7, max_tokens = 2000, stream = true } = req.body;

  // API Key（存在 Vercel 环境变量里，安全！）
  const API_KEYS = {
    deepseek: process.env.DEEPSEEK_API_KEY || 'sk-8cdfb57648e1415f8628eb0844e21a27',
    openai: process.env.OPENAI_API_KEY || '',
    zhipu: process.env.ZHIPU_API_KEY || '',
    qwen: process.env.QWEN_API_KEY || '',
    claude: process.env.CLAUDE_API_KEY || '',
  };

  const apiKey = API_KEYS[provider];
  if (!apiKey) {
    return res.status(400).json({ error: `未配置 ${provider} 的 API Key` });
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

      // 设置 SSE 头
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // 转发流式响应
      upstream.body.pipe(res);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
    return;
  }

  // 非流式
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

function getDefaultModel(provider) {
  const defaults = {
    openai: 'gpt-4o',
    deepseek: 'deepseek-chat',
    zhipu: 'glm-4-flash',
    qwen: 'qwen-max'
  };
  return defaults[provider] || 'gpt-4o';
}
