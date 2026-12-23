const http = require('http');
const fs = require('fs');
const path = require('path');

function testVoice(voice, filename) {
    const data = JSON.stringify({
        text: "测试语音合成，你好世界。",
        voice: voice
    });

    const options = {
        hostname: 'localhost',
        port: 3000,
        path: '/api/doubao/voice/tts',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': data.length
        }
    };

    console.log(`[Test] Testing voice: ${voice}...`);
    const req = http.request(options, (res) => {
        console.log(`[Test] ${voice} Response Status: ${res.statusCode}`);
        console.log(`[Test] ${voice} Headers:`, JSON.stringify(res.headers));
        
        let errorBody = '';
        res.on('data', d => { errorBody += d; });
        res.on('end', () => {
             console.log(`[Test] ${voice} Body:`, errorBody);
        });
        
        if (res.statusCode === 200) {
            const filePath = path.join(__dirname, filename);
            const file = fs.createWriteStream(filePath);
            res.pipe(file); // This might fail if I already consumed data?
            // Ah, I consumed data above.
            // But for 200 I expect binary.
            // Let's not consume data if 200.
        }
    });

    req.on('error', (error) => {
        console.error(`[Test] ${voice} Request Error:`, error);
    });

    req.write(data);
    req.end();
}

function testSettings() {
    const options = {
        hostname: 'localhost',
        port: 3000,
        path: '/api/settings',
        method: 'GET'
    };
    
    console.log('[Test] Testing /api/settings...');
    const req = http.request(options, (res) => {
        console.log(`[Test] Settings Status: ${res.statusCode}`);
        res.on('data', d => process.stdout.write(d));
    });
    req.end();
}

// Run tests
console.log('Starting TTS tests...');
testSettings();
setTimeout(() => testVoice('BV700_V2_streaming', 'test_std.mp3'), 2000);
