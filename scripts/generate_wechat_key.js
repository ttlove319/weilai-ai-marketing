import crypto from 'crypto';

function generateEncodingAESKey() {
    while (true) {
        const bytes = crypto.randomBytes(32);
        const base64 = bytes.toString('base64');
        // Base64 for 32 bytes will always be 44 chars long and end with '='
        // We need the first 43 chars.
        const key = base64.slice(0, 43);
        
        // Check if it contains only a-z, A-Z, 0-9
        if (/^[a-zA-Z0-9]+$/.test(key)) {
            return key;
        }
    }
}

console.log(generateEncodingAESKey());
