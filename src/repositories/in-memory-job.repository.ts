/**
 * =============================================================================
 * src/repositories/in-memory-job.repository.ts — In-memory JobRepository
 *
 * Temporary persistence for the first vertical slice. Jobs live in a process-local
 * array — suitable for development and tests, not for production durability.
 * Swap this implementation for PostgreSQL without changing SchedulerService.
 * =============================================================================
 */

import type { Job } from '../models/job';
import type { JobRepository } from './job.repository';

export class InMemoryJobRepository implements JobRepository {
  /** Simple array-backed store; order reflects insertion order. */
  private readonly jobs: Job[] = [];

  async create(job: Job): Promise<Job> {
    this.jobs.push(job);
    return job;
  }
}
