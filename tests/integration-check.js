const http = require('http');

async function testEndpoint(path, method = 'GET') {
    return new Promise((resolve) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: { 'Content-Type': 'application/json' }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                resolve({
                    status: res.statusCode,
                    body: data
                });
            });
        });

        req.on('error', (e) => {
            resolve({ error: e.message });
        });
        req.end();
    });
}

async function runTests() {
    console.log('Running Integration Tests...\n');
    let passed = 0;
    let failed = 0;

    // Test 1: Health Check
    console.log('Test 1: GET /api/health');
    const health = await testEndpoint('/api/health');
    if (health.status === 200 || health.status === 503) { // 503 is acceptable if installed=false
        console.log('✅ Passed:', health.body.substring(0, 100));
        passed++;
    } else {
        console.log('❌ Failed:', health);
        failed++;
    }

    // Test 2: Hot Articles (Public API)
    console.log('\nTest 2: GET /api/hot-articles');
    const articles = await testEndpoint('/api/hot-articles');
    if (articles.status === 200) {
        console.log('✅ Passed:', articles.body.substring(0, 100));
        passed++;
    } else {
        console.log('❌ Failed:', articles);
        failed++;
    }

    console.log(`\nTests Completed. Passed: ${passed}, Failed: ${failed}`);
}

// Wait for server to potentially start/stabilize
setTimeout(runTests, 2000);
