// 豆包API客户端服务 - 火山引擎版本

// 豆包API配置接口
export interface DoubaoApiConfig {
  apiKey?: string;
  apiSecret?: string;
  baseUrl?: string;
  appId?: string;
}

// 聊天消息接口
export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// API响应接口
export interface DoubaoApiResponse {
  choices?: Array<{
    message?: {
      content: string;
      role: string;
    };
  }>;
  data?: {
    choices?: Array<{
      message?: {
        content: string;
        role: string;
      };
    }>;
  };
  error?: {
    message: string;
    code: string;
  };
}

class DoubaoApiClient {
  private config: DoubaoApiConfig;
  private defaultBaseUrl = 'https://ark.cn-beijing.volces.com/api/v3'; // 火山引擎 Ark API 默认端点

  constructor(config?: DoubaoApiConfig) {
    // 尝试从环境变量获取配置，如果没有传入配置
    const envConfig: Partial<DoubaoApiConfig> = {};
    
    if (typeof window !== 'undefined') {
      // 在客户端环境中
      envConfig.apiKey = (window as any).NEXT_PUBLIC_DOBAO_API_KEY || 
                         process.env?.NEXT_PUBLIC_DOBAO_API_KEY || '';
      envConfig.apiSecret = (window as any).NEXT_PUBLIC_DOBAO_API_SECRET || 
                           process.env?.NEXT_PUBLIC_DOBAO_API_SECRET || undefined;
      envConfig.baseUrl = (window as any).NEXT_PUBLIC_DOBAO_BASE_URL || 
                          process.env?.NEXT_PUBLIC_DOBAO_BASE_URL || undefined;
      envConfig.appId = (window as any).NEXT_PUBLIC_DOBAO_APP_ID || 
                        process.env?.NEXT_PUBLIC_DOBAO_APP_ID || undefined;
    } else {
      // 在服务端环境中
      envConfig.apiKey = process.env?.NEXT_PUBLIC_DOBAO_API_KEY || '';
      envConfig.apiSecret = process.env?.NEXT_PUBLIC_DOBAO_API_SECRET || undefined;
      envConfig.baseUrl = process.env?.NEXT_PUBLIC_DOBAO_BASE_URL || undefined;
      envConfig.appId = process.env?.NEXT_PUBLIC_DOBAO_APP_ID || undefined;
    }

    this.config = {
      baseUrl: this.defaultBaseUrl,  // 使用火山引擎的默认URL
      ...envConfig,
      ...config // 传入的配置会覆盖环境变量配置
    };
    
    // 验证API密钥是否存在
    if (!this.config.apiKey) {
      console.warn('豆包API Key未配置。请在环境变量中设置NEXT_PUBLIC_DOBAO_API_KEY。');
    } else {
      console.log('豆包API客户端初始化成功，已配置APP ID:', this.config.appId || '未提供');
    }
  }

  // 发送聊天请求
  async sendChatRequest(messages: ChatMessage[]): Promise<string> {
    try {
      // 火山引擎豆包API认证头
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}` // 使用Bearer认证方式
      };

      // 准备请求体 - 火山引擎豆包标准格式
      const model =
        (this.config.appId && this.config.appId.startsWith('ep-'))
          ? this.config.appId
          : 'doubao-pro-4k';
      const requestBody = {
        model,
        messages,
        stream: false,
        temperature: 0.7,
        max_tokens: 800
      };

      // 构建请求URL
      const base = this.config.baseUrl || this.defaultBaseUrl;
      const requestUrl = base.endsWith('/chat/completions')
        ? base
        : `${base.replace(/\/$/, '')}/chat/completions`;
      
      console.log('发送豆包API请求:', {
        url: requestUrl,
        hasApiKey: !!this.config.apiKey
      });

      // 发送请求
      const response = await fetch(requestUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody)
      });

      const data = await response.json() as DoubaoApiResponse;
      console.log('豆包API响应:', data);
      
      // 处理HTTP错误
      if (!response.ok) {
        throw new Error(`HTTP错误! 状态码: ${response.status}, 错误信息: ${data.error?.message || '未知错误'}`);
      }

      // 火山引擎豆包响应格式处理
      if (data.choices?.[0]?.message?.content) {
        return data.choices[0].message.content;
      } else if (data.data?.choices?.[0]?.message?.content) {
        return data.data.choices[0].message.content;
      } else if (data.error) {
        // 错误响应
        throw new Error(`API错误: ${data.error.message} (错误码: ${data.error.code || '未知'})`);
      }

      throw new Error('无效的API响应');
    } catch (error) {
      console.error('豆包API请求失败:', error);
      throw error;
    }
  }
}

// 创建单例实例
let doubaoApiClientInstance: DoubaoApiClient | null = null;

/**
 * 获取豆包API客户端实例
 * @param config 可选的配置参数
 * @returns 豆包API客户端实例
 */
export const getDoubaoApiClient = (config?: DoubaoApiConfig): DoubaoApiClient => {
  if (!doubaoApiClientInstance) {
    doubaoApiClientInstance = new DoubaoApiClient(config);
  }
  return doubaoApiClientInstance;
};

/**
 * 与豆包进行聊天的便捷函数
 * @param messages 聊天消息数组
 * @param config 可选的配置参数
 * @returns 聊天响应内容
 */
export const chatWithDoubao = async (
  messages: ChatMessage[],
  config?: DoubaoApiConfig
): Promise<string> => {
  const client = getDoubaoApiClient(config);
  
  // 检查环境变量配置
  if (typeof window !== 'undefined') {
    // 在客户端环境中
    const envApiKey = (window as any).NEXT_PUBLIC_DOBAO_API_KEY || process.env?.NEXT_PUBLIC_DOBAO_API_KEY;
    if (!envApiKey) {
      console.warn('环境变量中未设置NEXT_PUBLIC_DOBAO_API_KEY，可能会导致API调用失败');
    }
  }
  
  return client.sendChatRequest(messages);
};

export default DoubaoApiClient;
