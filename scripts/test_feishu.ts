import { FEISHU_CONFIG, sendMessage } from '../lib/feishu';

async function testFeishu() {
  console.log('Testing Feishu Integration...');
  
  try {
      // 1. Get User ID by Email or Mobile (We need to find YOUR open_id)
      // Since we don't know your open_id yet, we can't send message easily.
      // But we can try to send to the hardcoded adminOpenId if it's correct.
      // Or we can try to get user list if permission enabled.
      
      console.log('Using Config:', FEISHU_CONFIG);
      
      // Try sending to the configured admin ID
      const res = await sendMessage(FEISHU_CONFIG.adminOpenId, { text: "Hello from Test Script" });
      console.log('Send Result:', res);
      
      if (res.code !== 0) {
          console.error('Failed. Maybe adminOpenId is wrong?');
          // If failed, maybe we need to find a valid user.
          // We can't list users without "contact:user.base:readonly" permission usually.
      }
      
  } catch (e) {
      console.error('Test Error:', e);
  }
}

testFeishu();
