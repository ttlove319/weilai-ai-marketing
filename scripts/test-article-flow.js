
const fs = require('fs');
const BASE_URL = 'http://localhost:3000';
const LOG_FILE = 'test_results.log';

function log(message) {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] ${message}\n`;
    fs.appendFileSync(LOG_FILE, logLine);
    console.log(message);
}

// Clear log file
fs.writeFileSync(LOG_FILE, '');

if (typeof fetch === 'undefined') {
    log('❌ Fetch is not defined! Use Node 18+');
    process.exit(1);
}

async function runTests() {
    log('Starting Comprehensive Article System Test...');
    let cookie = '';

    // 1. Admin Login
    log('[1/4] Testing Admin Login...');
    try {
        const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'admin', password: 'admin123' })
        });

        if (loginRes.ok) {
            log('✅ Login Successful');
            const setCookie = loginRes.headers.get('set-cookie');
            if (setCookie) {
                cookie = setCookie.split(';')[0];
                log('✅ Cookie received: ' + cookie.substring(0, 10) + '...');
            } else {
                log('❌ No cookie received');
            }
        } else {
            const text = await loginRes.text();
            log('❌ Login Failed: ' + text);
        }
    } catch (e) {
        log('❌ Login Request Failed: ' + e.message);
    }

    // 2. Article Generation (AI)
    log('[2/4] Testing Article Generation (AI Interface)...');
    try {
        const aiRes = await fetch(`${BASE_URL}/api/ai/rewrite`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookie
            },
            body: JSON.stringify({ 
                input: '人工智能正在改变世界', 
                type: 'generate_title' 
            })
        });

        if (aiRes.ok) {
            const text = await aiRes.text();
            log('✅ AI Response: ' + text);
        } else {
            const text = await aiRes.text();
            log('⚠️ AI Generation skipped/failed: ' + text);
        }
    } catch (e) {
        log('❌ AI Request Failed: ' + e.message);
    }

    // 3. Article Creation (Draft)
    log('[3/4] Testing Article Creation...');
    try {
        const draftRes = await fetch(`${BASE_URL}/api/hot-articles`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Cookie': cookie
            },
            body: JSON.stringify({ 
                title: 'Test Draft ' + Date.now(),
                content: '<p>Draft content</p>',
                status: 'draft',
                source: 'Test Script'
            })
        });

        if (draftRes.ok) {
            const data = await draftRes.json();
            log(`✅ Draft Created: ID=${data.id}, Status=${data.status}`);
        } else {
            const text = await draftRes.text();
            log('❌ Draft Creation Failed: ' + text);
        }
    } catch (e) {
        log('❌ Draft Request Failed: ' + e.message);
    }

    log('Test Completed.');
}

runTests().catch(e => {
    log('Unhandled error: ' + e);
    process.exit(1);
});
