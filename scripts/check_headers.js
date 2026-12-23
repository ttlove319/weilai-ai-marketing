
async function checkHeaders() {
    const url = 'http://localhost:3000/audio/tts/12f1dde45b8bb142a8caa7426c34bf916a4c78e5bcd615f29d45aafc096c937b.mp3';
    console.log(`Checking headers for: ${url}`);
    try {
        const res = await fetch(url, { method: 'HEAD' });
        console.log('Status:', res.status);
        console.log('Content-Type:', res.headers.get('content-type'));
        console.log('Content-Length:', res.headers.get('content-length'));
    } catch (e) {
        console.error('Fetch error:', e);
    }
}
checkHeaders();
