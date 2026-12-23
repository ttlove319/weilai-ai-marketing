
import fs from 'fs';
import path from 'path';

console.log('Clearing TTS Cache (Files only)...');

const audioDir = path.join(process.cwd(), 'public', 'audio', 'tts');
if (fs.existsSync(audioDir)) {
    const files = fs.readdirSync(audioDir);
    let count = 0;
    for (const file of files) {
        if (file.endsWith('.mp3')) {
            fs.unlinkSync(path.join(audioDir, file));
            count++;
        }
    }
    console.log(`Deleted ${count} MP3 files from ${audioDir}.`);
} else {
    console.log('Audio directory does not exist.');
}
