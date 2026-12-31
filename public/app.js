'use strict';
const $ = selector => document.querySelector(selector);
const input = $('#message');
const result = $('#result');
const upload = $('#file');
const button = $('#analyze');
const samples = {
  message: [
    'Check a message', 'Paste an email, text or chat message in English.', 'Paste a suspicious message here…',
    'Bank alert', 'URGENT: Your bank account will be suspended. Verify your password now at http://secure-bank-login.example.net',
    'Coffee plans', 'Are we still meeting for coffee at 3 pm? See you there!'
  ],
  link: [
    'Check a link', 'Inspect a web address without visiting it. Redirects are not followed.', 'https://example.org',
    'Hidden host', 'http://bank.example@verify-account.example.org/sign-in',
    'Simple link', 'https://example.org/news'
  ],
  qr: ['Check a QR code']
};
let mode = 'message';
let checks = 0;
let revision = 0;

function resetReport() {
  revision++;
  result.hidden = true;
  result.replaceChildren();
  $('#error').textContent = '';
  $('#decoded').textContent = '';
  $('#decoded').hidden = true;
  $('#counter').textContent = input.value.length.toLocaleString('en-US') + ' / 10,000';
  button.disabled = false;
  $('#analyze span').textContent = mode === 'qr' ? 'Read QR code' : 'Check ' + mode;
}

function clear() {
  input.value = '';
  upload.value = '';
  resetReport();
}

function changeMode(next) {
  mode = next;
  clear();
  for (const tab of document.querySelectorAll('[data-mode]')) tab.setAttribute('aria-pressed', tab.dataset.mode === mode);
  $('#title').textContent = samples[mode][0];
  $('#entry').hidden = mode === 'qr';
  $('#upload').hidden = mode !== 'qr';
  if (mode === 'qr') return;
  const [, prompt, placeholder, first, , second] = samples[mode];
  $('#prompt').textContent = prompt;
  input.placeholder = placeholder;
  $('#scam').textContent = first;
  $('#safe').textContent = second;
}

async function decode(file) {
  if (!file) throw Error('Choose an image of a QR code first.');
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw Error('Use a PNG, JPEG or WebP file up to 8 MB.');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch { throw Error('This image could not be read. Try a different PNG or JPEG.'); }
  try {
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const w = canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    const h = canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, w, h);
    context.drawImage(bitmap, 0, 0, w, h);
    const code = jsQR(context.getImageData(0, 0, w, h).data, w, h);
    if (!code?.data?.trim()) throw Error('No readable QR code found. Try a sharper crop with the full border visible.');
    return code.data;
  } finally { bitmap.close(); }
}

function line(tag, content) {
  const el = document.createElement(tag);
  el.textContent = content;
  result.append(el);
}

function report(data) {
  if (data.error) {
    $('#error').textContent = data.error;
    return;
  }
  checks++;
  $('#count').textContent = checks + (checks === 1 ? ' check' : ' checks') + ' this session';
  result.className = data.grade;
  line('h2', data.level);
  line('p', data.advice);
  for (const signal of data.signals) {
    line('h3', signal.label);
    line('p', signal.detail);
  }
  if (data.hosts.length) {
    line('h3', data.hosts.length === 1 ? 'Destination host' : 'Destination hosts');
    for (const host of data.hosts) line('code', host);
  }
  line('p', 'English rules only. AEGIS cannot confirm who sent a message or what a website contains.');
  result.hidden = false;
  result.focus({preventScroll:true});
  result.scrollIntoView({block:'nearest'});
}

async function check() {
  resetReport();
  const current = revision;
  try {
    if (mode !== 'qr') return report(Aegis.analyze(input.value, mode));
    button.disabled = true;
    $('#analyze span').textContent = 'Reading image…';
    const payload = await decode(upload.files[0]);
    if (current !== revision) return;
    const link = Aegis.parseLink(payload);
    const sensitive = /^(wifi|otpauth|otpauth-migration):/i.test(payload.trim());
    $('#decoded').textContent = sensitive ? 'Private QR settings hidden.' : 'QR content\n' + payload;
    $('#decoded').hidden = false;
    if (!link && /^[a-z][a-z0-9+.-]*:/i.test(payload.trim())) {
      report({grade:'review',level:'Special QR action', advice:'This code may open an app or change settings. Only proceed if you know the source and understand the action.', signals:[],hosts:[]});
    } else {
      report(Aegis.analyze(payload, link ? 'link' : 'message'));
    }
  } catch (err) {
    if (current === revision) $('#error').textContent = err.message;
  } finally {
    if (current === revision && mode === 'qr') {
      button.disabled = false;
      $('#analyze span').textContent = 'Read QR code';
    }
  }
}

for (const tab of document.querySelectorAll('[data-mode]')) tab.addEventListener('click', () => {
  if (tab.dataset.mode !== mode) changeMode(tab.dataset.mode);
});
for (const [id, index] of [['#scam',4], ['#safe',6]]) $(id).addEventListener('click', () => {
  input.value = samples[mode][index];
  resetReport();
  input.focus();
});
input.addEventListener('input', resetReport);
upload.addEventListener('change', resetReport);
$('#clear').addEventListener('click', () => {
  clear();
  (mode === 'qr' ? upload : input).focus();
});
button.addEventListener('click', check);
input.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') check();
});
$('#privacy').addEventListener('click', () => $('#privacyInfo').showModal());
$('#close').addEventListener('click', () => $('#privacyInfo').close());
window.addEventListener('pagehide', clear);
changeMode(mode);
