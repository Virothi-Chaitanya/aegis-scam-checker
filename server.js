'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml', '.txt':'text/plain'};
const assets = ['index.html', 'style.css', 'app.js', 'analyze.js', 'shield.svg', 'vendor/jsQR.js', 'vendor/jsQR-LICENSE.txt'];
const paths = new Map(assets.map(file => ['/' + file, file]));
paths.set('/', 'index.html');

function createServer() {
  return http.createServer((req, res) => {
    const file = paths.get(req.url.split('?')[0]);
    if (!file || !['GET','HEAD'].includes(req.method)) {
      res.writeHead(404);
      return res.end('Not found');
    }
    fs.readFile(path.join(__dirname, 'public', file), (error, data) => {
      if (error) { res.writeHead(500); return res.end('Unable to load asset'); }
      res.writeHead(200, {
        'content-type': types[path.extname(file)] + '; charset=utf-8',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'cache-control': 'no-store'
      });
      res.end(data);
    });
  });
}
if (require.main === module) {
  const server = createServer();
  server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
    console.log('AEGIS ready at http://127.0.0.1:' + server.address().port);
  });
}
module.exports = createServer;
