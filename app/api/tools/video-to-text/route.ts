import { NextRequest, NextResponse } from 'next/server';
import { parseVideo } from '@/app/actions/parse-video';
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleAIFileManager } from "@google/generative-ai/server";
import fs from 'fs';
import path from 'path';
import os from 'os';
import { promisify } from 'util';
import { pipeline } from 'stream';

const streamPipeline = promisify(pipeline);

export async function POST(req: NextRequest) {
  let tempFilePath = '';
  
  try {
    const body = await req.json();
    const { url } = body;

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    // 1. Check API Key
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Gemini API Key is not configured' }, { status: 500 });
    }

    // 2. Parse Video URL
    const videoInfo = await parseVideo(url);
    if (videoInfo.error || !videoInfo.videoUrl) {
      return NextResponse.json({ error: videoInfo.error || 'Failed to parse video URL' }, { status: 400 });
    }

    // 3. Download Video to Temp File
    const response = await fetch(videoInfo.videoUrl);
    if (!response.ok) {
        return NextResponse.json({ error: 'Failed to download video' }, { status: 400 });
    }

    const tempDir = os.tmpdir();
    const fileName = `video_${Date.now()}.mp4`;
    tempFilePath = path.join(tempDir, fileName);
    
    // @ts-ignore - response.body is a ReadableStream
    await streamPipeline(response.body, fs.createWriteStream(tempFilePath));

    // 4. Upload to Gemini
    const fileManager = new GoogleAIFileManager(apiKey);
    const uploadResult = await fileManager.uploadFile(tempFilePath, {
        mimeType: "video/mp4",
        displayName: videoInfo.title || "Video",
    });

    // 5. Generate Content
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const result = await model.generateContent([
      {
        fileData: {
          mimeType: uploadResult.file.mimeType,
          fileUri: uploadResult.file.uri
        }
      },
      { text: "请提取这个视频中的所有语音内容并转写为文字（Verbatim Transcript）。然后，基于这段内容，写一篇高质量的文案（Copywriting），风格要吸引人，适合社交媒体传播。请以JSON格式返回，包含 'transcript' 和 'copywriting' 两个字段。" }
    ]);

    const text = result.response.text();
    
    // 6. Cleanup (Gemini File)
    try {
        await fileManager.deleteFile(uploadResult.file.name);
    } catch (e) {
        console.warn('Failed to delete Gemini file:', e);
    }

    // Parse JSON from text if possible
    let jsonResult = { transcript: '', copywriting: text };
    try {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            jsonResult = JSON.parse(jsonMatch[0]);
        }
    } catch (e) {
        // Fallback
    }

    return NextResponse.json({
        title: videoInfo.title,
        cover: videoInfo.thumbnail,
        videoUrl: videoInfo.videoUrl, // Pass videoUrl for frontend playback
        ...jsonResult
    });

  } catch (error: any) {
    console.error('Video to text error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  } finally {
    // Cleanup local temp file
    if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
            fs.unlinkSync(tempFilePath);
        } catch (e) {
            console.error('Failed to delete temp file:', e);
        }
    }
  }
}
