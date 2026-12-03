// Keep the React listener aligned with Netlify Dev's target port.
process.env.PORT = '3000';
process.env.HOST = '127.0.0.1';
process.env.HTTPS = 'false';
process.env.BROWSER = 'none';
const net = require('node:net');
const probe = net.connect({ host: '127.0.0.1', port: 3000 });
probe.once('connect', () => {
  probe.destroy();
  console.log('Using the existing local server on port 3000.');
  // Keep Netlify's framework command alive while an external React server runs.
  setInterval(() => {}, 60000);
});
probe.once('error', () => {
  probe.destroy();
  console.log('Starting React on port 3000...');
  require('react-scripts/scripts/start');
});
probe.setTimeout(1000, () => probe.destroy(new Error('Port check timed out')));
