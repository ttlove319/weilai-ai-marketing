const environments = {
  production: { apiBaseUrl: 'https://www.weilai.wang' },
  development: { apiBaseUrl: 'http://127.0.0.1:3000' }
};

// 微信开发者工具中如需联调本机服务，可将此值临时改为 development。
const currentEnvironment = 'production';
const current = environments[currentEnvironment];

module.exports = {
  environment: currentEnvironment,
  apiBaseUrl: current.apiBaseUrl,
  requestTimeout: 30000,
  uploadTimeout: 60000
};
