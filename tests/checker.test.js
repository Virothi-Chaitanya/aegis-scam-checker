const test = require('node:test');
const assert = require('node:assert/strict');
const {analyze} = require('../public/analyze');
const jsQR = require('../public/vendor/jsQR');
const qr = require('./qr.json');

for (const [expected, message] of [
  ['high','URGENT: Your bank account is locked. Confirm your password now.'],
  ['high','Send me your OTP'],
  ['high','You won a prize! Pay a processing fee.'],
  ['high','Your account is blocked. Act now at https://example.org'],
  ['high','Please install AnyDesk so I can help.'],
  ['review','Please pay a redelivery fee.'],
  ['low','Coffee tomorrow at 10?'],
  ['low','Never share your password or OTP with anyone.'],
  ['low','Your verification code is 123456. Do not share it.'],
  ['low','The library opening times are at https://example.org/hours.']
]) test(message, () => assert.equal(analyze(message).grade,expected));

for (const [url, grade, host] of [
  ['https://bank.example@wrong.example/', 'high','wrong.example'],
  ['https://bit.ly/a','review','bit.ly'],
  ['https://[2001:db8::1]/','review','[2001:db8::1]'],
  ['http://secure-login.example.org/','high','secure-login.example.org'],
  ['https://bücher.example','review','xn--bcher-kva.example'],
  ['example.org','low','example.org']
]) test(url, () => {
  const result = analyze(url,'link');
  assert.equal(result.grade,grade);
  assert.deepEqual(result.hosts,[host]);
});

test('invalid and empty inputs produce no verdict', () => {
  for (const val of [' ', 'a'.repeat(10001), 'http://', 'mailto:user@example.org', 'not a link']) {
    assert.ok(analyze(val,'link').error);
  }
});
test('QR decoder reads the fixture without following it', () => {
  const width = (qr.size + 8) * 5;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let i = 0; i < width * width; i++) {
    const x = Math.floor((i % width) / 5) - 4;
    const y = Math.floor(i / width / 5) - 4;
    if (x >= 0 && y >= 0 && x < qr.size && y < qr.size && qr.modules[y * qr.size + x] === '1') {
      pixels.fill(0, i * 4, i * 4 + 3);
    }
  }
  const payload = jsQR(pixels,width,width).data;
  assert.equal(payload,'https://example.org/help');
  assert.deepEqual(analyze(payload,'link').hosts,['example.org']);
});
