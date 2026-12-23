import { WECHAT_CONFIG } from '../lib/wechat';

async function getAccessToken() {
    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${WECHAT_CONFIG.appId}&secret=${WECHAT_CONFIG.appSecret}`;
    console.log('Fetching Access Token...');
    const res = await fetch(url);
    const data = await res.json();
    
    if (data.errcode) {
        throw new Error(`Failed to get access token: ${data.errmsg}`);
    }
    
    console.log('Access Token fetched successfully.');
    return data.access_token;
}

async function createMenu() {
    try {
        const accessToken = await getAccessToken();
        const url = `https://api.weixin.qq.com/cgi-bin/menu/create?access_token=${accessToken}`;
        
        const menuData = {
            "button": [
                {
                    "type": "view",
                    "name": "首页",
                    "url": "https://www.weilai.wang/"
                },
                {
                    "type": "view",
                    "name": "行业热点",
                    "url": "https://www.weilai.wang/hot"
                },
                {
                    "type": "view",
                    "name": "最新动态",
                    "url": "https://www.weilai.wang/updates"
                }
            ]
        };
        
        console.log('Creating Menu:', JSON.stringify(menuData, null, 2));
        
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(menuData)
        });
        
        const data = await res.json();
        
        if (data.errcode === 0) {
            console.log('Menu created successfully!');
        } else {
            console.error('Failed to create menu:', data);
        }
        
    } catch (error) {
        console.error('Error:', error);
    }
}

createMenu();
