/**
 * =============================================================================
 * src/app.ts — Express application factory
 *
 * Configures middleware, health check, and route mounting. Separated from
 * index.ts so the HTTP stack can be tested or reused without starting a listener.
 * Dependencies (controllers) are passed in — the app does not construct services.
 * =============================================================================
 */

import express, { type Express, type Request, type Response } from 'express';

import type { JobController } from './controllers/job.controller';
import { createJobRoutes } from './routes/job.routes';

/**
 * Build the Express app with injected controllers.
 * Call listen() from index.ts after wiring the dependency graph.
 */
export function createApp(jobController: JobController): Express {
  const app = express();

  app.use(express.json());

  app.get('/health', (_req: Request, res: Response): void => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/jobs', createJobRoutes(jobController));

  return app;
}
