
const fs = require('fs');
const BASE_URL = 'http://localhost:3000';
const LOG_FILE = 'mobile_test_results.log';

function log(message) {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] ${message}\n`;
    fs.appendFileSync(LOG_FILE, logLine);
    console.log(message);
}

// Clear log file
fs.writeFileSync(LOG_FILE, '');

if (typeof fetch === 'undefined') {
    log('❌ Fetch is not defined! Use Node 18+');
    process.exit(1);
}

async function runTests() {
    log('Starting Mobile Client Flow Test...');
    let authToken = '';
    const testUser = {
        username: 'mobileuser_' + Date.now(),
        password: 'password123',
        nickname: 'Mobile Tester'
    };

    // 1. Register App User
    log('\n[1/5] Testing App User Registration...');
    try {
        const regRes = await fetch(`${BASE_URL}/api/app/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(testUser)
        });

        if (regRes.ok) {
            const data = await regRes.json();
            authToken = data.token;
            log(`✅ Registration Successful. User ID: ${data.user.id}, Token acquired.`);
        } else {
            const text = await regRes.text();
            log('❌ Registration Failed: ' + text);
            // If failed, try login in case user exists (though random username makes this unlikely)
        }
    } catch (e) {
        log('❌ Registration Request Failed: ' + e.message);
    }

    if (!authToken) {
        log('🛑 Stopping tests due to authentication failure.');
        return;
    }

    // 2. Login App User (Verify Login Endpoint)
    log('\n[2/5] Testing App User Login...');
    try {
        const loginRes = await fetch(`${BASE_URL}/api/app/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: testUser.username, password: testUser.password })
        });

        if (loginRes.ok) {
            const data = await loginRes.json();
            log(`✅ Login Verification Successful. User: ${data.user.nickname}`);
            // Update token just in case
            authToken = data.token; 
        } else {
            log('❌ Login Failed: ' + await loginRes.text());
        }
    } catch (e) {
        log('❌ Login Request Failed: ' + e.message);
    }

    // 3. Create User Post (Mobile Article Creation)
    log('\n[3/5] Testing User Post Creation...');
    let postId = 0;
    const postTitle = 'Mobile Post ' + Date.now();
    try {
        const postRes = await fetch(`${BASE_URL}/api/app/user/posts`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ 
                title: postTitle,
                content: '<p>This is a post from mobile client test.</p>',
                categoryId: 'general'
            })
        });

        if (postRes.ok) {
            const data = await postRes.json();
            postId = data.id;
            log(`✅ User Post Created: ID=${data.id}, Title="${data.title}"`);
        } else {
            log('❌ User Post Creation Failed: ' + await postRes.text());
        }
    } catch (e) {
        log('❌ User Post Request Failed: ' + e.message);
    }

    // 4. View Hot Articles (Mobile Feed)
    log('\n[4/5] Testing Mobile Feed (Hot Articles)...');
    try {
        // Fetch public feed
        const feedRes = await fetch(`${BASE_URL}/api/hot-articles?limit=50`);
        
        if (feedRes.ok) {
            const items = await feedRes.json();
            log(`✅ Feed Fetched: ${items.length} items retrieved.`);
            
            // Check if our new post is in the feed
            const foundMyPost = items.find(item => item.title === postTitle);
            if (foundMyPost) {
                log(`✅ VERIFIED: User post "${postTitle}" appears in the public feed.`);
            } else {
                log(`⚠️ User post "${postTitle}" NOT found in the first 50 items of public feed. (Might be separate feeds or caching)`);
            }

            // Check if we can see drafts (assuming previous test created a draft with specific title pattern if possible, 
            // but we don't know the draft title from here easily unless we hardcode or query DB. 
            // Instead, we check if any item has status 'draft')
            const drafts = items.filter(item => item.status === 'draft');
            if (drafts.length > 0) {
                log(`❌ SECURITY WARNING: Found ${drafts.length} DRAFT items in public feed!`);
            } else {
                log(`✅ Security Check: No drafts found in public feed.`);
            }

        } else {
            log('❌ Feed Fetch Failed: ' + await feedRes.text());
        }
    } catch (e) {
        log('❌ Feed Request Failed: ' + e.message);
    }

    // 5. Verify Permissions (Attempt Admin Action)
    log('\n[5/5] Testing Permission Boundaries (Attempting Admin Action)...');
    try {
        const adminRes = await fetch(`${BASE_URL}/api/hot-articles`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}` // Using App User Token
            },
            body: JSON.stringify({ 
                title: 'Hacker Article',
                content: 'This should not exist',
                status: 'published'
            })
        });

        if (adminRes.status === 403 || adminRes.status === 401) {
            log(`✅ Permission Verified: Admin API rejected App User with status ${adminRes.status}.`);
        } else if (adminRes.ok) {
            log(`❌ SECURITY FAILURE: App User was able to create Admin Article! ID=${(await adminRes.json()).id}`);
        } else {
            log(`ℹ️ Admin API returned unexpected status: ${adminRes.status} (Likely failed for other reasons, which is good)`);
        }
    } catch (e) {
        log('❌ Permission Check Request Failed: ' + e.message);
    }

    log('\nMobile Flow Test Completed.');
}

runTests().catch(e => {
    log('Unhandled error: ' + e);
    process.exit(1);
});
