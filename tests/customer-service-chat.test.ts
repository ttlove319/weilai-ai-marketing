import assert from 'node:assert/strict';
import test from 'node:test';
import { callAiApi } from '../lib/services/aiService';
import {
  buildGroundedFallbackAnswer,
  CUSTOMER_SERVICE_PROMPT,
  selectServiceCards,
  type CustomerServiceContext,
} from '../lib/services/customerServiceKnowledge';

const context: CustomerServiceContext = {
  serviceCatalog: '',
  caseLibrary: '[企业智能官网方案参考](https://www.weilai.wang/gallery/1)：公开展示官网规划。',
  kbContext: '未检索到直接匹配的已发布知识库内容。',
  siteArticles: '未检索到可核验的站内相关文章。',
};

test('fallback replies stay concise and conversational', () => {
  const serviceReply = buildGroundedFallbackAnswer('你们能做什么？', context);
  const priceReply = buildGroundedFallbackAnswer('做一个企业官网多少钱？', context);
  const priceAndTimelineReply = buildGroundedFallbackAnswer('做一个企业官网多少钱，多久能上线？', context);
  const caseReply = buildGroundedFallbackAnswer('有企业官网案例可以参考？', context);
  const contactReply = buildGroundedFallbackAnswer('怎么联系你们？', context);

  assert.doesNotMatch(serviceReply, /^\s*-/m);
  assert.match(priceReply, /数千元至数万元/);
  assert.match(priceAndTimelineReply, /数千元至数万元/);
  assert.match(priceAndTimelineReply, /2–4 周/);
  assert.match(caseReply, /gallery\/1/);
  assert.match(contactReply, /13954192613/);
  assert.ok(serviceReply.length < 180);
  assert.ok(priceReply.length < 180);
});

test('service and case grounding selects only relevant cards', () => {
  assert.deepEqual(selectServiceCards('企业知识库私有化要多久？', 1).map(card => card.id), ['rag']);
  assert.deepEqual(selectServiceCards('做一个小程序多少钱？', 1).map(card => card.id), ['app']);
  assert.match(CUSTOMER_SERVICE_PROMPT, /高情商/);
  assert.match(CUSTOMER_SERVICE_PROMPT, /不要套用/);
});

test('Ark AKLT requests sign date and payload hash headers', async (t) => {
  const originalFetch = global.fetch;
  let authorization = '';
  global.fetch = async (_input, init) => {
    authorization = new Headers(init?.headers).get('Authorization') || '';
    return new Response(JSON.stringify({ choices: [{ message: { content: '真实 AI 回复' } }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { global.fetch = originalFetch; });

  const answer = await callAiApi('你好', {
    csAiProvider: 'ark',
    doubao: { apiKey: 'AKLT-test-access-key', apiSecret: 'test-secret', appId: 'ep-test' },
  }, '系统提示');

  assert.equal(answer, '真实 AI 回复');
  assert.match(authorization, /SignedHeaders=content-type;host;x-content-sha256;x-date/);
});
