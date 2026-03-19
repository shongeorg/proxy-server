const net = require('net');
const os = require('os');

const PORT = process.env.PORT || 1080;

function getLocalIP() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

const server = net.createServer();

server.on('connection', (socket) => {
  socket.once('data', (data) => {
    if (data[0] !== 0x05) {
      socket.end();
      return;
    }

    socket.write(Buffer.from([0x05, 0x00]));

    socket.once('data', (data) => {
      if (data[0] !== 0x05 || data[1] !== 0x01) { 
        socket.end(); 
        return; 
      }
      
      const addrType = data[3];
      let hostname, port, offset;

      if (addrType === 0x01) {
        hostname = data.slice(4, 8).join('.');
        offset = 8;
      } else if (addrType === 0x03) {
        const len = data[4];
        hostname = data.slice(5, 5 + len).toString();
        offset = 5 + len;
      } else if (addrType === 0x04) {
        hostname = data.slice(4, 20).reduce((s, b, i) => s + (i % 2 ? b.toString(16).padStart(2, '0') + ':' : b.toString(16).padStart(2, '0')), '').slice(0, -1);
        offset = 20;
      } else {
        socket.end();
        return;
      }

      port = data.readUInt16BE(offset);
      const clientIP = socket.remoteAddress.replace('::ffff:', '');
      console.log(`[${clientIP}] -> ${hostname}:${port}`);

      const remote = net.connect(port, hostname, () => {
        socket.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]));
        remote.pipe(socket);
        socket.pipe(remote);
      });

      remote.on('error', () => socket.destroy());
      socket.on('error', () => remote.destroy());
    });
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const localIP = getLocalIP();
  console.log(`SOCKS5 proxy running on ${localIP}:${PORT}`);
  console.log(`========================================`);
  console.log(`Server IP: ${localIP}`);
  console.log(`Port: ${PORT}`);
  console.log(`========================================`);
});