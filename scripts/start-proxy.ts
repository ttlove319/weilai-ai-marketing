
import { createWebSocketProxy } from '../lib/websocketProxy';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env file
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const port = parseInt(process.env.PROXY_PORT || '8081', 10);

console.log('Starting WebSocket Proxy on port', port);

const proxy = createWebSocketProxy({
  port,
  path: '/ws',
  debug: true
});

proxy.start();

// Handle termination
process.on('SIGINT', () => {
  console.log('Stopping proxy...');
  proxy.stop();
  process.exit(0);
});
