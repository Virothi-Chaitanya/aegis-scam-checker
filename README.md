# AEGIS

A browser-based scam checker for English messages, web addresses and QR codes. It explains warning signs and offers recovery steps for someone who already acted.

## Use it

Open `public/index.html` in a modern browser or run `node server.js` with Node.js 22 or newer and visit http://127.0.0.1:4173. No installation, API keys or database are required.

- **Message** checks for requests for secrets, pressure, threats, unusual payments and related warning signs.
- **Link** extracts the destination hostname without visiting the site. It can flag disguised destinations, shortened links, IP addresses, internationalized names and HTTP links.
- **QR code** reads one clear PNG, JPEG or WebP image up to 8 MB. The decoded content is displayed as text. Some sensitive formats such as Wi-Fi settings are hidden. Switching tabs clears the previous input.
- **Recovery guide** covers links, shared credentials and payments. See the FTC guides on [phishing](https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams) and [scam recovery](https://consumer.ftc.gov/articles/what-do-if-you-were-scammed).

## How it works

The browser loads static assets. Checks run in this tab and do not call a server. The page does not store scan history. The hosting provider handles normal asset requests and the FTC link opens an external site.

`public/analyze.js` applies English pattern matching and URL parsing. Each matching rule contributes its weight once. A total of five or more yields High risk, a positive lower total prompts review, and zero indicates no obvious warning signs. These weights are heuristic and have not been calibrated on a production dataset. False positives and missed scams are possible. The checker does not authenticate a sender, check reputation, fetch content or follow redirects.

## Test and deploy

Run `node --test tests/checker.test.js` to test the rules, URL handling and QR fixture. The fixture encodes https://example.org/help. The optional local server only serves the static files.

Import the repository into Vercel as a static site. The root `vercel.json` selects `public` as the output directory. No build step is needed.

## Third-party code

The bundled [jsQR 1.4.0](https://github.com/cozmo/jsQR) decoder is distributed unchanged under the [Apache License 2.0](public/vendor/jsQR-LICENSE.txt).
