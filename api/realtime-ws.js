import http from 'http';
import WebSocket, { WebSocketServer } from 'ws';

const SUPABASE_WSS_ORIGIN = 'wss://brwejckvrixzrxuevjkx.supabase.co';

const server = http.createServer((req, res) => {
  res.writeHead(426, { 'Content-Type': 'text/plain' });
  res.end('Upgrade Required: WebSocket endpoint only');
});

const wss = new WebSocketServer({ server });

wss.on('connection', (clientWs, req) => {
  const incomingUrl = new URL(req.url || '/realtime/v1/websocket', 'https://localhost');
  const upstreamUrl = SUPABASE_WSS_ORIGIN + '/realtime/v1/websocket' + incomingUrl.search;
  const protocols = req.headers['sec-websocket-protocol'];

  const upstreamWs = new WebSocket(
    upstreamUrl,
    protocols ? protocols.split(',').map((p) => p.trim()) : undefined
  );
  const pending = [];

  upstreamWs.on('open', () => {
    while (pending.length > 0 && upstreamWs.readyState === WebSocket.OPEN) {
      const msg = pending.shift();
      upstreamWs.send(msg.data, { binary: msg.isBinary });
    }
  });

  clientWs.on('message', (data, isBinary) => {
    if (upstreamWs.readyState === WebSocket.OPEN) {
      upstreamWs.send(data, { binary: isBinary });
    } else if (upstreamWs.readyState === WebSocket.CONNECTING) {
      pending.push({ data, isBinary });
    }
  });

  upstreamWs.on('message', (data, isBinary) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(data, { binary: isBinary });
    }
  });

  const closeBoth = () => {
    try {
      if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
    } catch (e) {}
    try {
      if (upstreamWs.readyState === WebSocket.OPEN) upstreamWs.close();
    } catch (e) {}
  };

  clientWs.on('close', closeBoth);
  clientWs.on('error', closeBoth);
  upstreamWs.on('close', closeBoth);
  upstreamWs.on('error', closeBoth);
});

export default server;
