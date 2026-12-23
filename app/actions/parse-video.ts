'use server';

import * as cheerio from 'cheerio';

export interface VideoInfo {
  title: string;
  thumbnail?: string;
  videoUrl?: string;
  platform?: string;
  description?: string;
  error?: string;
}

export async function parseVideo(url: string): Promise<VideoInfo> {
  if (!url) {
    return { title: '', error: '请输入视频地址' };
  }

  try {
    // Basic URL validation
    try {
      new URL(url);
    } catch {
      return { title: '', error: '无效的 URL 格式' };
    }

    // Determine Platform
    let platform = 'Unknown';
    if (url.includes('youtube.com') || url.includes('youtu.be')) platform = 'YouTube';
    else if (url.includes('bilibili.com')) platform = 'Bilibili';
    else if (url.includes('douyin.com')) platform = 'Douyin';
    else if (url.includes('tiktok.com')) platform = 'TikTok';

    // Special handling for Platforms
    if (platform === 'Douyin') {
      return await parseDouyin(url);
    }
    if (platform === 'Bilibili') {
      return await parseBilibili(url);
    }

    // Default handling for other platforms
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      },
      next: { revalidate: 60 }
    });

    if (!response.ok) {
      return { title: '', error: `无法访问该地址 (Status: ${response.status})` };
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // Extract Metadata
    const title = $('meta[property="og:title"]').attr('content') || $('title').text() || '未命名视频';
    const thumbnail = $('meta[property="og:image"]').attr('content');
    const description = $('meta[property="og:description"]').attr('content');
    let videoUrl = $('meta[property="og:video"]').attr('content') || $('meta[property="og:video:url"]').attr('content');

    return {
      title: title.trim(),
      thumbnail,
      videoUrl,
      platform,
      description: description?.trim()
    };

  } catch (error) {
    console.error('Parse video error:', error);
    return { title: '', error: '解析失败，请检查链接是否有效' };
  }
}

async function parseDouyin(url: string): Promise<VideoInfo> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
      },
      redirect: 'follow',
      next: { revalidate: 60 }
    });

    if (!response.ok) {
      return { title: '', error: `无法访问抖音地址 (Status: ${response.status})` };
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    let title = $('title').text() || '抖音视频';
    let thumbnail: string | undefined;
    let videoUrl: string | undefined;
    let description: string | undefined;

    // Try finding data in scripts
    $('script').each((i, el) => {
        const content = $(el).html() || '';
        if (content.includes('window._ROUTER_DATA')) {
            const startIndex = content.indexOf('window._ROUTER_DATA = ');
            if (startIndex !== -1) {
                let jsonStr = content.substring(startIndex + 'window._ROUTER_DATA = '.length);
                const endIndex = jsonStr.indexOf('};');
                if (endIndex !== -1) {
                    jsonStr = jsonStr.substring(0, endIndex + 1);
                }

                try {
                    const json = JSON.parse(jsonStr);
                    if (json.loaderData) {
                         Object.keys(json.loaderData).forEach(key => {
                            const data = json.loaderData[key];
                            if (!data) return;

                            let itemList = data.item_list;
                            if (!itemList && data.videoInfoRes) {
                                itemList = data.videoInfoRes.item_list;
                            }

                            if (itemList && itemList.length > 0) {
                                const item = itemList[0];
                                title = item.desc || title;
                                description = item.desc;
                                videoUrl = item.video?.play_addr?.url_list?.[0];
                                thumbnail = item.video?.cover?.url_list?.[0];
                            }
                         });
                    }
                } catch (e) {
                    console.error('Douyin JSON Parse Error:', e);
                }
            }
        }
    });
    
    // Fallback to meta tags if script parsing failed
    if (!videoUrl) {
         title = $('meta[property="og:title"]').attr('content') || title;
         thumbnail = $('meta[property="og:image"]').attr('content') || thumbnail;
         description = $('meta[property="og:description"]').attr('content') || description;
         videoUrl = $('meta[property="og:video"]').attr('content') || $('meta[property="og:video:url"]').attr('content');
    }

    return {
      title: title.trim(),
      thumbnail,
      videoUrl,
      platform: 'Douyin',
      description: description?.trim()
    };

  } catch (error) {
    console.error('Douyin Parse Error:', error);
    return { title: '', error: '解析抖音视频失败' };
  }
}

async function parseBilibili(url: string): Promise<VideoInfo> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.bilibili.com/',
      },
      next: { revalidate: 60 }
    });

    if (!response.ok) {
       return { title: '', error: `无法访问B站地址 (Status: ${response.status})` };
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    let title = $('meta[property="og:title"]').attr('content') || $('title').text() || 'Bilibili 视频';
    let thumbnail = $('meta[property="og:image"]').attr('content');
    let description = $('meta[property="og:description"]').attr('content');
    let videoUrl: string | undefined;

    // Fix thumbnail URL if it's missing protocol
    if (thumbnail && thumbnail.startsWith('//')) {
        thumbnail = 'https:' + thumbnail;
    }
    
    // Sometimes Bilibili meta images are heavily resized, try to find better one from scripts if needed
    // But usually og:image is fine.
    
    // Clean up title
    title = title.replace('_哔哩哔哩_bilibili', '').trim();

    // 1. Try API Call first
    let bvid = '';
    let cid = '';
    
    $('script').each((i, el) => {
        const content = $(el).html() || '';
        if (content.includes('window.__INITIAL_STATE__')) {
            const match = content.match(/window\.__INITIAL_STATE__\s*=\s*(\{.*?\});/s);
            if (match) {
                try {
                    const json = JSON.parse(match[1]);
                    bvid = json.bvid;
                    if (!cid && json.videoData && json.videoData.pages) {
                        cid = json.videoData.pages[0].cid;
                    }
                    // Try to get high res cover from initial state if available
                    if (json.videoData && json.videoData.pic) {
                        thumbnail = json.videoData.pic;
                        if (thumbnail && thumbnail.startsWith('//')) {
                             thumbnail = 'https:' + thumbnail;
                        }
                    }
                } catch (e) {
                    // ignore
                }
            }
        }
    });

    if (bvid && cid) {
        try {
            const apiUrl = `https://api.bilibili.com/x/player/playurl?bvid=${bvid}&cid=${cid}&qn=64&fnval=1&platform=html5&high_quality=1`;
            const apiRes = await fetch(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Referer': 'https://www.bilibili.com/',
                }
            });
            const apiJson = await apiRes.json();
            if (apiJson.data && apiJson.data.durl && apiJson.data.durl.length > 0) {
                videoUrl = apiJson.data.durl[0].url;
            }
        } catch (e) {
            console.error('Bilibili API Error:', e);
        }
    }

    // 2. Fallback to __playinfo__
    if (!videoUrl) {
        $('script').each((i, el) => {
            const content = $(el).html() || '';
            if (content.includes('window.__playinfo__')) {
                 const match = content.match(/window\.__playinfo__\s*=\s*(\{.*?\});/s);
                 if (match) {
                     try {
                         const json = JSON.parse(match[1]);
                         if (json.data?.durl && json.data.durl.length > 0) {
                             videoUrl = json.data.durl[0].url;
                         } 
                         else if (json.data?.dash?.video && json.data.dash.video.length > 0) {
                            videoUrl = json.data.dash.video[0].baseUrl || json.data.dash.video[0].base_url;
                         }
                     } catch (e) {
                         // ignore
                     }
                 }
            }
        });
    }

    if (!videoUrl) {
         videoUrl = $('meta[property="og:video"]').attr('content') || $('meta[property="og:video:url"]').attr('content');
    }

    return {
      title,
      thumbnail,
      videoUrl,
      platform: 'Bilibili',
      description: description?.trim(),
      error: !videoUrl ? '该视频可能需要登录或为Dash格式，暂无法提取直链' : undefined
    };

  } catch (error) {
     console.error('Bilibili Parse Error:', error);
     return { title: '', error: '解析B站视频失败' };
  }
}
