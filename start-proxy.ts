
import { WebSocketProxy } from './lib/websocketProxy';

console.log('Starting standalone WebSocket Proxy...');

const proxy = new WebSocketProxy({ 
    port: 8081, 
    path: '/ws', 
    debug: true 
});

try {
    proxy.start();
    console.log('WebSocket Proxy is running on ws://localhost:8081/ws');
} catch (e) {
    console.error('Failed to start proxy:', e);
}

// Keep alive
process.on('SIGINT', () => {
    console.log('Stopping proxy...');
    proxy.stop();
    process.exit();
});
