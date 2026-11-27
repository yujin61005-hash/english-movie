import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleBeatTts,
  handleRegenerateBeat,
  handleStoryboard,
} from './api/_lib/geminiHandlers';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

app.post('/api/storyboard', (req, res) => {
  void handleStoryboard(req, res);
});

app.post('/api/storyboard/regenerate-beat', (req, res) => {
  void handleRegenerateBeat(req, res);
});

app.post('/api/tts/beat', (req, res) => {
  void handleBeatTts(req, res);
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = isProd ? Number(process.env.PORT) || 3000 : 3000;

  let viteInstance: { middlewares: express.RequestHandler; close: () => Promise<void> } | null = null;
  let viteInitPromise: Promise<void> | null = null;

  if (!isProd) {
    viteInitPromise = (async () => {
      const { createServer } = await import('vite');
      viteInstance = await createServer({
        server: {
          middlewareMode: true,
          hmr: false,
          ws: false,
        },
        appType: 'spa',
      });
    })();

    app.use(async (req, res, next) => {
      if (!viteInstance && viteInitPromise) {
        await viteInitPromise;
      }
      if (viteInstance) {
        viteInstance.middlewares(req, res, next);
      } else {
        next();
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Running Late server listening on http://localhost:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      if (viteInstance) {
        viteInstance.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer();
