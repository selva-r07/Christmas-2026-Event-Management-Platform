import path from 'node:path';
import express from 'express';
import { createApp } from './api/index.ts';

// Local development / `npm start` wrapper. The shared API lives in api/index.ts
// so the Vercel serverless function can ship it as a single self-contained file.
async function startServer() {
  const app = createApp();
  const isProduction =
    process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Loyola PEM server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
