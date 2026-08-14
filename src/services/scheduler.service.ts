/**
 * =============================================================================
 * src/services/scheduler.service.ts — Scheduler application service
 *
 * Orchestrates job acceptance: builds domain records and delegates persistence
 * to JobRepository. Depends ONLY on the repository interface (SOLID: Dependency
 * Inversion). No HTTP, Express, or storage implementation details here.
 * =============================================================================
 */

import { randomUUID } from 'node:crypto';

import type { CreateJobInput, Job } from '../models/job';
import type { JobRepository } from '../repositories/job.repository';

export class SchedulerService {
  /**
   * Constructor injection — wiring happens in index.ts (manual DI, no container).
   */
  constructor(private readonly jobRepository: JobRepository) {}

  /**
   * Accept a new job: assign identity, set initial status, persist, return.
   */
  async createJob(input: CreateJobInput): Promise<Job> {
    const job: Job = {
      id: randomUUID(),
      type: input.type,
      payload: input.payload,
      runAt: input.runAt,
      status: 'scheduled',
      createdAt: new Date(),
    };

    return this.jobRepository.create(job);
  }
}
