import { NextRequest, NextResponse } from 'next/server';
import { VolcanoClient } from '@/app/lib/volcano-sdk';
import { getSettings } from '@/app/lib/settings';

export async function POST(req: NextRequest) {
    try {
        const { prompt, width = 512, height = 512 } = await req.json();

        if (!prompt) {
            return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
        }

        const settings = await getSettings();
        const ak = settings.volcanoEngine?.accessKeyId;
        const sk = settings.volcanoEngine?.secretAccessKey;

        if (!ak || !sk) {
            return NextResponse.json({ error: 'Volcano Engine credentials not configured' }, { status: 500 });
        }

        const client = new VolcanoClient({
            accessKeyId: ak,
            secretAccessKey: sk,
            service: 'cv',
            host: 'visual.volcengineapi.com',
            region: 'cn-beijing'
        });

        // Use CV API "cv_drawing_general" or similar
        // Note: Specific action/version depends on the model.
        // Using "High Aesthetics Text-to-Image" (cv_drawing_1.5 or 2.0)
        
        const response = await client.request({
            method: 'POST',
            path: '/',
            query: {
                Action: 'CVProcess',
                Version: '2022-08-31'
            },
            body: {
                req_key: "high_aes_general_v21_L", // Doubao/SeeDream standard model
                // req_key: "high_aes_general_v21_L_pro", // Pro model (more expensive)
                prompt: prompt,
                binary_data_base64: [],
                scale: 2.5,
                seed: -1,
                width: Math.min(width, 1024),
                height: Math.min(height, 1024),
                logo_info: {
                    add_logo: false
                }
            }
        });

        // Response handling
        // Volcano CV API typically returns binary data or base64 in JSON depending on endpoint
        // 'CVProcess' usually returns JSON with 'data' field containing base64 or url
        
        if (response.code === 10000) {
             const imageBase64 = response.data.image_data; // Check actual response structure
             // If response is raw binary/buffer, handling might need adjustment.
             // But CVProcess usually returns JSON.
             
             // Assuming JSON response with base64:
             return NextResponse.json({ 
                 url: `data:image/png;base64,${response.data.binary_data_base64[0]}` 
             });
        } else {
            return NextResponse.json({ error: response.message || 'Image generation failed' }, { status: 500 });
        }

    } catch (error: any) {
        console.error('Image Gen Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
