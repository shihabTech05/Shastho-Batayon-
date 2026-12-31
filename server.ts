import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  generateJiggashaReply,
  getChatConfigStatus,
  validateJiggashaRequest,
} from './server/jiggasha.ts';

dotenv.config({ path: ['.env.local', '.env'] });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Lightweight per-IP sliding-window rate limiter to protect the server key/quota
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const hits = (rateBuckets.get(ipKey) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateBuckets.set(ipKey, hits);
    return true;
  }
  hits.push(now);
  rateBuckets.set(ipKey, hits);
  if (rateBuckets.size > 500) {
    for (const [key, list] of rateBuckets.entries()) {
      const fresh = list.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, fresh);
    }
  }
  return false;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // Basic security headers for same-origin app
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const status = getChatConfigStatus();
    res.json({ ok: true, chatConfigured: status.chatConfigured });
  });

  app.post('/api/jiggasha', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = req.ip || req.socket.remoteAddress || 'local';
    if (isRateLimited(ip)) {
      res.status(429).json({ ok: false, code: 'RATE_LIMITED' });
      return;
    }

    const validated = validateJiggashaRequest(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, code: validated.code });
      return;
    }

    const result = await generateJiggashaReply(validated.data);
    if (!result.ok) {
      // Log only sanitized metadata — never keys or full user prompts
      console.warn(`[jiggasha] error code=${result.code} status=${result.status}`);
      res.status(result.status).json({ ok: false, code: result.code });
      return;
    }

    res.json({
      ok: true,
      reply: result.reply,
      model: result.model,
    });
  });

  // Never serve unknown /api/* routes with SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, code: 'NOT_FOUND' });
  });

  // Block public serving of attached reference artifacts in dev as well
  app.use('/assets/aistudio', (_req: Request, res: Response) => {
    res.status(404).end();
  });

  if (!isProduction) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: 'index.html' }));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    } else {
      resMissingDist(app);
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    const cfg = getChatConfigStatus();
    console.log(
      `Shastho Batayon server listening on http://localhost:${PORT} (mode=${isProduction ? 'prod' : 'dev'}, chatConfigured=${cfg.chatConfigured})`
    );
  });
}

function resMissingDist(app: express.Express) {
  app.get('*', (_req: Request, res: Response) => {
    res.status(503).send('Production bundle missing. Run npm run build first.');
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err instanceof Error ? err.message : 'unknown error');
  process.exit(1);
});
