import express, { type RequestHandler } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import apiRouter from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { corsOrigins, env } from './config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  // Resolve the web dist path at startup
  const candidates = [
    path.resolve(__dirname, '../../../web/dist'),
    path.resolve(process.cwd(), '../web/dist'),
    path.resolve(process.cwd(), 'apps/web/dist'),
  ];
  const distPath = candidates.find((p) => fs.existsSync(p)) ?? null;

  // Helmet — disable CSP in dev so the Vite-built assets load without
  // needing to enumerate every hash/nonce. In production, tighten this.
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }) as RequestHandler,
  );

  // CORS — allow configured origins for API calls; assets are same-origin
  // When serving the frontend from the same port, allow http://localhost:PORT
  const serverOrigin = `http://localhost:${env.port}`;
  app.use(
    cors({
      origin(origin, cb) {
        // No origin = same-origin request (browser asset fetch, curl, etc.)
        if (!origin) return cb(null, true);
        if (corsOrigins.includes(origin)) return cb(null, true);
        if (origin === serverOrigin) return cb(null, true);
        cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }) as RequestHandler);
  app.use(cookieParser() as RequestHandler);

  // Expose the Socket.IO server to route handlers (set in index.ts).
  app.use(((req, _res, next) => {
    (req as any).io = req.app.get('io');
    next();
  }) as RequestHandler);

  if (env.isProd) {
    app.set('trust proxy', 1);
  }

  // Serve static assets BEFORE the API router so Express can send the
  // correct Content-Type for .js/.css files without hitting any middleware
  // that would override the response.
  if (distPath) {
    app.use(
      express.static(distPath, {
        // Let Express set the correct MIME type; never fall through to JSON
        setHeaders(res, filePath) {
          if (filePath.endsWith('.js')) res.setHeader('Content-Type', 'application/javascript');
          if (filePath.endsWith('.css')) res.setHeader('Content-Type', 'text/css');
        },
      }) as RequestHandler,
    );
  }

  // API routes
  app.use('/api/v1', apiRouter);

  // SPA fallback — send index.html for every non-API, non-asset route
  if (distPath) {
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
