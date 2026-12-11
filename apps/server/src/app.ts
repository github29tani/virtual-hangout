import express, { type RequestHandler } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import apiRouter from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { corsOrigins, env } from './config/env.js';

export function createApp() {
  const app = express();

  app.use(helmet() as RequestHandler);
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || corsOrigins.includes(origin)) cb(null, true);
        else cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }) as RequestHandler);
  app.use(cookieParser() as RequestHandler);

  if (env.isProd) {
    app.set('trust proxy', 1);
  }

  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
