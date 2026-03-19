const http = require('http');
const https = require('https');
const url = require('url');
const { URL } = require('url');

const PROXY_PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const targetUrl = parsedUrl.searchParams.get('target');
  
  if (!targetUrl) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Missing target URL parameter' }));
    return;
  }

  const options = {
    protocol: targetUrl.startsWith('https') ? 'https:' : 'http:',
    hostname: new URL(targetUrl).hostname,
    path: new URL(targetUrl).pathname + new URL(targetUrl).search,
    method: req.method,
    headers: req.headers,
    timeout: 30000,
  };

  delete options.headers.host;

  const proxyReq = https.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Proxy error', message: err.message }));
  });

  req.pipe(proxyReq);
});

server.listen(PROXY_PORT, () => {
  console.log(`Proxy server running on port ${PROXY_PORT}`);
});