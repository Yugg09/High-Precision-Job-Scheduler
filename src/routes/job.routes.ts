/**
 * =============================================================================
 * src/routes/job.routes.ts — Job HTTP routes
 *
 * Maps URL paths and HTTP methods to controller handlers. Routes do not contain
 * business logic — they only wire Express to the controller (Single Responsibility).
 * =============================================================================
 */

import { Router } from 'express';

import type { JobController } from '../controllers/job.controller';

/**
 * Factory builds a router with injected controller — supports manual DI at bootstrap.
 */
export function createJobRoutes(jobController: JobController): Router {
  const router = Router();

  router.post('/', jobController.createJob);

  return router;
}
