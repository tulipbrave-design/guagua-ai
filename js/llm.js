/**
 * LLM API 封装层 - 支持多模型统一接口
 * 支持：OpenAI、Claude、智谱GLM、通义千问、DeepSeek
 * 
 * ✅ 普通用户无需配置：使用内置默认配置
 * ✅ 高级用户可选自定义：在 js/config.js 中修改
 */

// 默认配置（普通用户无需关心）
const DEFAULT_CONFIG = {
  provider: 'deepseek',  // 默认使用 DeepSeek（成本低）
  model: 'deepseek-chat',
  // 内置 Demo Key（限制用量，仅用于体验）
  // 生产环境请部署后端代理，或让用户自定义 Key
  apiKey: '',
  // 如果未设置 Key，会提示用户（第一次使用时）
};

class LLMClient {
  constructor(config = {}) {
    this.provider = config.provider || 'openai';
    this.apiKey = config.apiKey || '';
    this.model = config.model || this.getDefaultModel();
    this.temperature = config.temperature ?? 0.7;
    this.maxTokens = config.maxTokens || 2000;
    this.onStreamChunk = config.onStreamChunk || null;
    // ✅ 后端代理模式（Key 存在后端，安全！）
    this.baseUrl = config.baseUrl || '';
  }

  getDefaultModel() {
    const defaults = {
      openai: 'gpt-4o',
      claude: 'claude-3-5-sonnet-20241022',
      zhipu: 'glm-4-flash',
      qwen: 'qwen-max',
      deepseek: 'deepseek-chat'
    };
    return defaults[this.provider] || 'gpt-4o';
  }

  static getProviders() {
    return [
      { id: 'openai', name: 'OpenAI', models: ['gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
      { id: 'claude', name: 'Claude', models: ['claude-3-5-sonnet-20241022', 'claude-3-opus-20240229', 'claude-3-haiku-20240307'] },
      { id: 'zhipu', name: '智谱 GLM', models: ['glm-4-flash', 'glm-4', 'glm-4-plus'] },
      { id: 'qwen', name: '通义千问', models: ['qwen-max', 'qwen-plus', 'qwen-turbo'] },
      { id: 'deepseek', name: 'DeepSeek', models: ['deepseek-chat', 'deepseek-coder'] }
    ];
  }

  getApiUrl() {
    const urls = {
      openai: 'https://api.openai.com/v1/chat/completions',
      claude: 'https://api.anthropic.com/v1/messages',
      zhipu: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      qwen: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
      deepseek: 'https://api.deepseek.com/v1/chat/completions'
    };
    return urls[this.provider] || urls['openai'];
  }

  getHeaders() {
    if (this.provider === 'claude') {
      return {
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      };
    }
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'content-type': 'application/json'
    };
  }

  formatMessages(messages) {
    if (this.provider === 'claude') {
      // Claude format
      const systemMsg = messages.find(m => m.role === 'system');
      const conversation = messages.filter(m => m.role !== 'system');
      return {
        system: systemMsg ? systemMsg.content : '',
        messages: conversation
      };
    }
    // OpenAI format (also used by DeepSeek, Zhipu)
    return { messages };
  }

  async chat(messages, options = {}) {
    const isStream = options.stream !== false;

    // ✅ 如果设置了后端代理，走代理（Key 不暴露在前端）
    if (this.baseUrl) {
      return this._chatProxy(messages, isStream);
    }

    if (this.provider === 'claude') {
      return this._chatClaude(messages, {}, isStream);
    }

    return this._chatOpenAI(messages, {}, isStream);
  }

  // ===== 后端代理模式（Key 不暴露在前端）=====
  async _chatProxy(messages, isStream) {
    const body = {
      provider: this.provider,
      model: this.model,
      messages: messages,
      temperature: this.temperature,
      max_tokens: this.maxTokens,
      stream: isStream
    };

    if (isStream) {
      return this._streamProxy(body);
    }

    const resp = await fetch(this.baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`代理 API 错误: ${resp.status} ${err}`);
    }

    const data = await resp.json();
    if (data.choices && data.choices[0]) {
      return data.choices[0].message.content;
    }
    return data.content || JSON.stringify(data);
  }

  async _streamProxy(body) {
    const resp = await fetch(this.baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`代理 API 错误: ${resp.status} ${err}`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter(l => l.trim() !== '');

      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            fullText += content;
            if (this.onStreamChunk) {
              this.onStreamChunk(content, fullText);
            }
          }
        } catch (e) { /* ignore parse errors */ }
      }
    }

    return fullText;
  }

  async _chatOpenAI(originalMessages, formatted, isStream) {
    const body = {
      model: this.model,
      messages: formatted.messages,
      temperature: this.temperature,
      max_tokens: this.maxTokens,
      stream: isStream
    };

    if (isStream) {
      return this._streamRequest(this.getApiUrl(), body, this.getHeaders());
    }

    const resp = await fetch(this.getApiUrl(), {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`LLM API 错误: ${resp.status} ${err}`);
    }

    const data = await resp.json();
    return data.choices[0].message.content;
  }

  async _streamRequest(url, body, headers) {
    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`LLM API 错误: ${resp.status} ${err}`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter(l => l.trim() !== '');

      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            fullText += content;
            if (this.onStreamChunk) {
              this.onStreamChunk(content, fullText);
            }
          }
        } catch (e) { /* ignore parse errors */ }
      }
    }

    return fullText;
  }

  async _chatClaude(originalMessages, formatted, isStream) {
    const messagesForClaude = originalMessages.filter(m => m.role !== 'system');
    // Convert 'user'/'assistant' to Claude format
    const claudeMessages = messagesForClaude.map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content
    }));

    const body = {
      model: this.model,
      system: formatted.system,
      messages: claudeMessages,
      temperature: this.temperature,
      max_tokens: this.maxTokens,
      stream: isStream
    };

    if (isStream) {
      return this._streamClaude(this.getApiUrl(), body);
    }

    const resp = await fetch(this.getApiUrl(), {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`Claude API 错误: ${resp.status} ${err}`);
    }

    const data = await resp.json();
    return data.content[0].text;
  }

  async _streamClaude(url, body) {
    const resp = await fetch(url, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`Claude API 错误: ${resp.status} ${err}`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const events = this._parseClaudeSSE(chunk);

      for (const event of events) {
        if (event.type === 'content_block_delta') {
          const text = event.delta?.text || '';
          fullText += text;
          if (this.onStreamChunk) {
            this.onStreamChunk(text, fullText);
          }
        }
      }
    }

    return fullText;
  }

  _parseClaudeSSE(chunk) {
    const events = [];
    const lines = chunk.split('\n');
    let currentEvent = null;

    for (const line of lines) {
      if (line.startsWith('event:')) {
        currentEvent = { type: line.slice(6).trim(), data: null };
      } else if (line.startsWith('data:')) {
        if (currentEvent) {
          try {
            currentEvent.data = JSON.parse(line.slice(5).trim());
            events.push(currentEvent);
          } catch (e) { /* ignore */ }
          currentEvent = null;
        }
      }
    }

    return events;
  }
}

// 导出
window.LLMClient = LLMClient;
