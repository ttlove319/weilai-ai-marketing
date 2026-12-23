
import fs from 'fs';
import path from 'path';
import { generateTTS } from '../app/lib/doubao-tts';

async function test() {
    console.log('Starting TTS Debug Test...');
    try {
        const text = '这是一个测试，检查音频是否生成正常。';
        console.log(`Generating TTS for: "${text}"`);
        
        const buffer = await generateTTS(text);
        
        console.log(`Buffer received. Size: ${buffer.length} bytes`);
        
        if (buffer.length === 0) {
            console.error('ERROR: Buffer is empty!');
        } else {
            const outputPath = path.join(process.cwd(), 'debug_output.mp3');
            fs.writeFileSync(outputPath, buffer);
            console.log(`Audio saved to ${outputPath}`);
            
            // Inspect first few bytes
            console.log('First 10 bytes:', buffer.subarray(0, 10).toString('hex'));
        }
    } catch (error) {
        console.error('Test Failed:', error);
    }
}

test();
