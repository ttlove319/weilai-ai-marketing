
import http from 'http';

const filename = '12f1dde45b8bb142a8caa7426c34bf916a4c78e5bcd615f29d45aafc096c937b.mp3';
const path = `/audio/tts/${filename}`;

const options = {
  hostname: 'localhost',
  port: 3000,
  path: path,
  method: 'HEAD',
};

console.log(`Checking ${path}...`);
const req = http.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  console.log(`HEADERS: ${JSON.stringify(res.headers, null, 2)}`);
});

req.on('error', (e) => {
  console.error(`problem with request: ${e.message}`);
});

req.end();
