const net = require('net');
const PORT = process.env.PORT || 3000;

const server = net.createServer((client) => {
  client.on('error', (err) => {
    console.log('Client error:', err.message);
  });

  client.once('data', (chunk) => {
    const data = chunk.toString();
    const lines = data.split('\r\n');
    const [method, target] = lines[0].split(' ');

    if (method.toUpperCase() !== 'CONNECT') {
      client.end('HTTP/1.1 405 Method Not Allowed\r\n\r\n');
      return;
    }

    const [host, port] = target.split(':');
    const targetPort = port ? parseInt(port, 10) : 443;

    const remote = net.connect(targetPort, host, () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      client.pipe(remote);
      remote.pipe(client);
    });

    remote.on('error', (err) => {
      console.log('Remote error:', err.message);
      client.end(`HTTP/1.1 502 Bad Gateway\r\n\r\n${err.message}`);
    });

    client.on('error', () => remote.destroy());
    remote.on('close', () => client.destroy());
  });
});

server.on('error', (err) => {
  console.error('Server error:', err);
});

server.listen(PORT, () => {
  console.log(`HTTP proxy listening on port ${PORT}`);
});