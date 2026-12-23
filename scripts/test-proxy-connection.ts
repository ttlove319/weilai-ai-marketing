
import WebSocket from 'ws';

const ws = new WebSocket('ws://localhost:8081/ws');

ws.on('open', () => {
  console.log('Connected to Proxy');
  // Send connect_podcast message with credentials from environment variables
  ws.send(JSON.stringify({
    type: 'connect_podcast',
    data: {
      appId: process.env.VOLC_APP_ID || '',
      accessToken: process.env.VOLC_ACCESS_TOKEN || '',
      secretKey: process.env.VOLC_SECRET_KEY || '',
      resourceId: 'volc.service_type.10050',
      url: 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts' 
    }
  }));
});

ws.on('message', (data) => {
  console.log('Received:', data.toString());
});

ws.on('error', (err) => {
  console.error('Connection Error:', err);
});

ws.on('close', (code, reason) => {
  console.log('Closed:', code, reason);
});
