/**
 * =============================================================================
 * src/index.ts — application entry point and dependency wiring
 *
 * Boots the process: loads env, builds the dependency graph via constructor
 * injection (manual DI — no tsyringe), creates the Express app, and starts
 * the HTTP listener. This is the only place concrete implementations are chosen.
 * =============================================================================
 */

import 'dotenv/config';

import { createApp } from './app';
import { JobController } from './controllers/job.controller';
import { InMemoryJobRepository } from './repositories/in-memory-job.repository';
import { SchedulerService } from './services/scheduler.service';

const port = Number(process.env.PORT) || 3000;

// Manual dependency injection — concrete types wired at the composition root.
const jobRepository = new InMemoryJobRepository();
const schedulerService = new SchedulerService(jobRepository);
const jobController = new JobController(schedulerService);

const app = createApp(jobController);

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
