
const fs = require('fs');

async function testChatLatency() {
    console.log('Testing Chat API Latency and Response...');
    const BASE_URL = 'http://localhost:3000';
    
    // Mock a simple chat request
    const payload = {
        text: '你好，请帮我生成一篇关于人工智能未来的短文',
        context: { page: '/mobile/chat', platform: 'mobile' },
        scene: 'article_generation' // Force the scene that was causing timeouts
    };

    console.log('Sending request...');
    const start = Date.now();
    
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 65000); // Test client timeout > 60s
        
        const res = await fetch(`${BASE_URL}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        const duration = Date.now() - start;
        
        console.log(`Response received in ${duration}ms`);
        
        if (res.ok) {
            const data = await res.json();
            console.log('✅ Status: OK');
            console.log('Response Preview:', data.text.substring(0, 100) + '...');
            
            if (data.text.includes('人工智能')) {
                console.log('✅ Content verification passed');
            } else {
                console.log('⚠️ Content verification warning: Response might be fallback/mock');
            }
            
            if (data.action === 'SHOW_PUBLISH_BUTTON') {
                console.log('✅ Action verification passed: SHOW_PUBLISH_BUTTON received');
            } else {
                console.log('⚠️ Action verification warning: SHOW_PUBLISH_BUTTON not received');
            }

        } else {
            console.error('❌ Request failed with status:', res.status);
            console.error(await res.text());
        }
        
    } catch (e) {
        console.error('❌ Request failed:', e.message);
    }
}

testChatLatency();
