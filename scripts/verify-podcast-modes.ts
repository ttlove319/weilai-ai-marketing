
import WebSocket from 'ws';

async function getCredentials() {
  const res = await fetch('http://localhost:3000/api/doubao/podcast/token');
  if (!res.ok) {
    throw new Error(`Failed to fetch podcast token: ${res.status}`);
  }
  const data = await res.json() as any;
  return {
    appId: data.appId,
    accessToken: data.accessToken,
    secretKey: data.secretKey,
    resourceId: data.resourceId,
    wsUrl: data.wsUrl
  };
}

async function run() {
  console.log('Fetching credentials...');
  const creds = await getCredentials();
  console.log('Credentials obtained.');

  const ws = new WebSocket('ws://localhost:8081/ws');

  ws.on('open', () => {
    console.log('Connected to Proxy');
    
    // 1. Connect Podcast
    ws.send(JSON.stringify({
      type: 'connect_podcast',
      data: {
        appId: creds.appId,
        accessToken: creds.accessToken,
        secretKey: creds.secretKey,
        resourceId: creds.resourceId,
        url: creds.wsUrl
      }
    }));
  });

  ws.on('message', (data: any, isBinary: boolean) => {
    // Note: ws v8 callback signature is (data, isBinary)
    // But data is RawData which is Buffer | ArrayBuffer | Buffer[]
    
    const msgString = data.toString();
    console.log(`Received message. IsBinary: ${isBinary}. Length: ${data.length}`);
    
    if (!isBinary) {
      try {
        const msg = JSON.parse(msgString);
        console.log('Received JSON:', msg.type);

        if (msg.type === 'podcast_connected') {
          console.log('Podcast Connected (JSON event). Testing Modes...');
          testPromptMode(ws);
        }
      } catch (e) {
        console.log('Received text but not JSON:', msgString);
      }
    } else {
      console.log(`Received Binary Data: ${data.length} bytes`);
      // It might be that the proxy sends everything as binary? 
      // Or maybe we missed the JSON event.
      // Let's assume if we get binary data from Volcano (handshake), we are connected.
      
      // We'll set a timeout to start testing if we haven't already
      if (!(ws as any)._testStarted) {
         (ws as any)._testStarted = true;
         console.log('Received binary handshake, assuming connected. Starting test in 1s...');
         setTimeout(() => testPromptMode(ws), 1000);
      }
    }
  });

  ws.on('error', (e) => {
    console.error('WS Error:', e);
    process.exit(1);
  });
}

function testPromptMode(ws: WebSocket) {
  console.log('--- Testing Prompt Mode (Action 4) ---');
  const payload = {
    input_id: 'test_prompt_mode',
    prompt_text: '请用幽默的风格介绍一下人工智能',
    action: 4,
    use_head_music: false,
    use_tail_music: false
  };
  ws.send(JSON.stringify({
    type: 'podcast_synthesis',
    data: payload
  }));

  // Wait 5 seconds then test Dialog Mode
  setTimeout(() => {
    testDialogMode(ws);
  }, 5000);
}

function testDialogMode(ws: WebSocket) {
  console.log('--- Testing Dialog Mode (Action 3) ---');
  const payload = {
    input_id: 'test_dialog_mode',
    nlp_texts: [
      { text: '你好，我是主持人。', speaker: 'zh_male_qn_sirius_bigtts' },
      { text: '你好，我是嘉宾。', speaker: 'zh_female_vv_uranus_bigtts' }
    ],
    action: 3,
    use_head_music: false,
    use_tail_music: false
  };
  ws.send(JSON.stringify({
    type: 'podcast_synthesis',
    data: payload
  }));

  // Wait 5 seconds then exit
  setTimeout(() => {
    console.log('Tests Completed.');
    ws.close();
    process.exit(0);
  }, 5000);
}

run().catch(console.error);
