import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { registerRoutes } from './src/server/routes.ts';
import { attachWebSocketGateway } from './src/server/ws.ts';

dotenv.config();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  const server = http.createServer(app);
  attachWebSocketGateway(server);
  registerRoutes(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(3000, '0.0.0.0', () => {
    console.log('VornRoom server listening on http://0.0.0.0:3000');
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
