import assert from 'node:assert/strict';
import { encrypt } from '../app/lib/crypto';
import { __maskEncryptedSecretForDisplay } from '../app/lib/settings';

const plain = 'sk-test-1234567890';
const c1 = encrypt(plain);
const c2 = encrypt(plain);

assert.notEqual(c1, c2);

const m1 = __maskEncryptedSecretForDisplay(c1);
const m2 = __maskEncryptedSecretForDisplay(c2);

assert.equal(m1, m2);
assert.ok(m1 && m1.includes('****'));

console.log('ok');

