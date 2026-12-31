'use strict';

// The same pure functions run in the browser and in the Node test suite.
const Aegis = (() => {
  const patterns = [
    ['Time pressure', /\b(urgent(ly)?|immediat(e|ely)|act now|right now|final (notice|warning)|expires? (today|soon)|within (the next )?\d+ (mins?|minutes?|hours?))\b/i, 1,
      'A deadline can make it harder to check the story. Give yourself time.'],
    ['Account or delivery problem', /\b(account|card|parcel|package|delivery|payment|kyc)\b.{0,52}\b(hold|held|blocked|suspend(ed)?|lock(ed)?|close[ds]?|cancelled|failed|expired|restricted|disabled|on hold|pending)\b/i, 2,
      'Check the status in the official app or website you usually use.'],
    ['Request for a secret', /\b(send|share|forward|tell|read|provide|verify|confirm|reply with|enter|give|submit|update|validate|need)\b.{0,52}?\b(password|passcode|pin|otp|cvv|login details|verification code|one[- ]time (code|password|passcode)|security code|recovery phrase|seed phrase|2fa code)\b/i, 5,
      'Keep passwords and sign-in codes private. A request for one can put your account at risk.'],
    ['Unusual payment', /\b(gift cards?|wire transfer|western union|crypto(currency)?|bitcoin|upfront (payment|fee)|processing fee|registration fee|release fee|refundable deposit|redelivery fee)\b/i, 3,
      'Check who will receive the money and why. Be wary of advance fees and hard-to-reverse payments.'],
    ['Payment instructions', /\b(send (me )?(money|funds)|transfer (your |the )?(money|funds|balance)|pay (now|a (small )?fee|to (claim|unlock|receive))|scan (the |this )?qr.{0,25}(receive|refund)|new bank details)\b/i, 2,
      'Confirm the request with the intended recipient through a separate, trusted channel.'],
    ['Threats', /\b(arrest(ed)?|legal action|arrest warrant|police action|prosecution|heavy fine)\b/i, 3,
      'Do not let intimidation rush you into paying or giving out information.'],
    ['Unexpected reward', /\b(you( have|'ve)? (been selected|won|are (a |the )?winner)|claim (your |a )?(reward|prize|refund|winnings)|free money|lottery winner|guaranteed returns?|double your money)\b/i, 2,
      'Treat an unexpected windfall with caution, especially if you must pay to receive it.'],
    ['Pressure to stay silent', /\b(do not tell|don.t tell|keep (it|this) (a )?secret|don.t call|do not call|between us)\b/i, 2,
      'Check with someone you trust before acting.'],
    ['Remote access request', /\b(install|download|open|enable|give me)\b.{0,45}\b(anydesk|teamviewer|remote (access|control|desktop)|screen sharing)\b/i, 5,
      'Decline unexpected requests to share your screen or give someone control of your device.']
  ];

  function parseLink(raw) {
    const value = raw.trim();
    if (!value || /\s/.test(value) || /^(?!https?:)[a-z][a-z0-9+.-]*:(?!\d)/i.test(value)) return null;
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
      if (!url.hostname.includes('.') && !url.hostname.startsWith('[')) return null;
      if (url.hostname.split('.').some(label => !label)) return null;
      return url;
    } catch { return null; }
  }

  function analyze(raw, kind = 'message') {
    const text = raw.normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').trim();
    if (!text) return {error: 'Enter something to check first.'};
    if (raw.length > 10000) return {error:'Use 10,000 characters or fewer.'};
    const links = kind === 'link' ? [parseLink(text)] : Array.from(
      text.matchAll(/(?:https?:\/\/|www\.)[^\s<>"']+|(?<![\w@.])(?:[a-z0-9-]+\.)+(?:com|org|net|io|in|co|me|ly|app|top|xyz|info|dev|test|example|bank|online|site)\b(?:\/[^\s<>"']*)?/gi),
      m => parseLink(m[0].replace(/[.,!?)\]}]+$/g, ''))
    ).filter(Boolean);
    if (kind === 'link' && !links[0]) return {error:'Enter one web address, such as example.org or https://example.org.'};

    const found = new Map();
    const add = (label, weight, detail) => found.set(label, {label, weight, detail});
    if (kind !== 'link') {
      const words = text.replace(/\s+/g, ' ').replace(/\b(never|do not|don.t)\s+(share|send|disclose|give|forward|tell|provide)\b/gi, '');
      for (const [label, pattern, weight, detail] of patterns) {
        if (pattern.test(words)) add(label, weight, detail);
      }
      if (links.length && found.size) add('Link with a request or warning', 2, 'Open a known website yourself to check the claim.');
    }
    for (const url of links) {
      const host = url.hostname.toLowerCase();
      if (url.username || url.password) add('Misleading address', 5, 'Text before the @ sign can disguise the destination. Check the host shown below.');
      if (url.protocol === 'http:') add('Unencrypted link', 2, 'This address uses HTTP. Avoid entering personal details.');
      if (/^(?:\d{1,3}\.){3}\d{1,3}$|^\[/.test(host)) add('Numeric destination', 2, 'An IP address can make the site owner difficult to identify.');
      if (/(^|\.)xn--/.test(host)) add('Internationalized name', 2, 'The encoded domain may contain lookalike characters. Compare it carefully.');
      if (/(^|\.)(bit\.ly|tinyurl\.com|t\.co|is\.gd|cutt\.ly|rb\.gy|shorturl\.at|rebrand\.ly)$/.test(host)) add('Shortened link', 2, 'The final site is hidden. Ask for the original address.');
      if (/(^|[.-])(verify|unlock|secure|login|account|update|payment|claim|kyc)([.-]|$)/.test(host) && (host.split('.').length > 3 || host.includes('-'))) add('Account language in the domain', 3, 'Words like “secure” or “login” can imitate an official address. Compare the entire domain.');
    }
    const signals = [...found.values()].sort((a,b) => b.weight - a.weight);
    const sum = signals.reduce((n,s) => n + s.weight, 0);
    const grade = sum >= 5 ? 'high' : sum ? 'review' : 'low';
    const [level, advice] = {
      high: ['High risk', 'Stop before you click, reply or pay. Contact the person or organization using a number you already trust.'],
      review: ['Take a closer look', 'Verify the sender and the request independently before acting.'],
      low: ['No obvious warning signs', 'This check can miss scams. Confirm unexpected requests even when nothing is flagged.']
    }[grade];
    return {grade, level, advice, signals, hosts:[...new Set(links.map(url => url.hostname))]};
  }
  return {analyze, parseLink};
})();
if (typeof module !== 'undefined') module.exports = Aegis;
