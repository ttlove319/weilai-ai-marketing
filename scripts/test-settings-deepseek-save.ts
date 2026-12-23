import assert from 'node:assert/strict';
import { __buildSettingsWritePayload } from '../app/lib/settings';

const { data, createData } = __buildSettingsWritePayload(
  {
    deepseek: {
      apiKey: 'sk-test',
      baseUrl: 'https://api.deepseek.com',
      model: 'deepseek-chat'
    }
  },
  null
);

assert.ok(createData.siteName && typeof createData.siteName === 'string');
assert.ok(createData.siteDescription && typeof createData.siteDescription === 'string');
assert.ok(createData.siteKeywords && typeof createData.siteKeywords === 'string');
assert.ok(createData.author && typeof createData.author === 'string');

assert.ok(typeof createData.deepseekApiKey === 'string');
assert.notEqual(createData.deepseekApiKey, 'sk-test');
assert.ok(createData.deepseekApiKey.includes(':'));
assert.equal(createData.deepseekBaseUrl, 'https://api.deepseek.com');
assert.equal(createData.deepseekModel, 'deepseek-chat');

assert.equal(Object.prototype.hasOwnProperty.call(data, 'handFlowEnabled'), false);
assert.equal(Object.prototype.hasOwnProperty.call(data, 'doubaoUseMock'), false);

console.log('ok');

