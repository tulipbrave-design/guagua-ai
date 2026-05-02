/**
 * 呱呱 - 用户配置文件
 * 
 * ✅ 普通用户：无需修改，直接使用默认配置
 * ✅ 高级用户：可以在这里填写你自己的 API Key
 * 
 * 如何获取 API Key？
 * - DeepSeek：https://platform.deepseek.com/（推荐，便宜）
 * - OpenAI：https://platform.openai.com/
 * - 智谱 GLM：https://open.bigmodel.cn/
 * - 通义千问：https://dashscope.aliyun.com/
 */

const GUAGUA_CONFIG = {
  // ===== 普通用户无需修改 =====
  // 如果这里留空，会使用内置的 Demo Key（有用量限制）
  provider: 'deepseek',  // 可选: openai, claude, zhipu, qwen, deepseek
  apiKey: '',             // 留空则使用后端代理
  model: '',              // 留空则使用默认模型

  // ✅ 使用后端代理（推荐！Key 存在后端，安全）
  // 本地开发：http://localhost:3000/api/chat
  // 线上部署：/api/chat（自动适配）
  backendProxy: typeof window !== 'undefined' && window.location.hostname === 'localhost' 
    ? 'http://localhost:3000/api/chat' 
    : '/api/chat',

  // 是否允许用户在界面上修改配置（默认 false）
  allowUserConfig: false,
};

// 不要修改以下内容
window.__GUAGUA_CONFIG__ = GUAGUA_CONFIG;
