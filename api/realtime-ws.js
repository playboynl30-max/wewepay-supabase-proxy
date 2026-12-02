import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';

const SUPABASE_WSS_ORIGIN = 'wss://brwejckvrixzrxuevjkx.supabase.co';
const wss = new WebSocketServer({ noServer: true });

const server = http.createServer((req, res) => {
  res.writeHead(426, { 'Content-Type': 'text/plain' });
  res.end('Upgrade Required: WebSocket endpoint only');
});

server.on('upgrade', (req, socket, head) => {
  const incomingUrl = new URL(req.url || '/realtime/v1/websocket', 'https://localhost');
  const upstreamUrl = ${SUPABASE_WSS_ORIGIN}/realtime/v1/websocket${incomingUrl.search};
  const protocols = req.headers['sec-websocket-protocol'];

  wss.handleUpgrade(req, socket, head, (clientWs) => {
    const upstreamWs = new WebSocket(
      upstreamUrl,
      protocols ? protocols.split(',').map((p) => p.trim()) : undefined
    );
    const pendingToUpstream = [];

    upstreamWs.on('open', () => {
      while (pendingToUpstream.length > 0 && upstreamWs.readyState === WebSocket.OPEN) {
        const { data, isBinary } = pendingToUpstream.shift();
        upstreamWs.send(data, { binary: isBinary });
      }
    });

    clientWs.on('message', (data, isBinary) => {
      if (upstreamWs.readyState === WebSocket.OPEN) {
        upstreamWs.send(data, { binary: isBinary });
      } else if (upstreamWs.readyState === WebSocket.CONNECTING) {
        pendingToUpstream.push({ data, isBinary });
      }
    });

    upstreamWs.on('message', (data, isBinary) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data, { binary: isBinary });
      }
    });

    const closeBoth = () => {
      try { if (clientWs.readyState === WebSocket.OPEN) clientWs.close(); } catch {}
      try { if (upstreamWs.readyState === WebSocket.OPEN) upstreamWs.close(); } catch {}
    };

    clientWs.on('close', closeBoth);
    clientWs.on('error', closeBoth);
    upstreamWs.on('close', closeBoth);
    upstreamWs.on('error', closeBoth);
  });
});

export default server;