const http = require('http');

function testRoute(path) {
    const options = {
        hostname: 'localhost',
        port: 3000,
        path: path,
        method: 'POST'
    };
    
    console.log(`[Test] Testing ${path}...`);
    const req = http.request(options, (res) => {
        console.log(`[Test] ${path} Status: ${res.statusCode}`);
        res.on('data', d => process.stdout.write(d));
    });
    req.end();
}

testRoute('/api/test-tts');
