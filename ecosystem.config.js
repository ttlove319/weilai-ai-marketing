module.exports = {
  apps: [
    {
      name: 'weilai4-app',
      script: 'node',
      args: '.next/standalone/server.js -p 3001',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        HOSTNAME: '0.0.0.0'
      }
    }
  ]
};
