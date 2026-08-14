/**
 * =============================================================================
 * src/repositories/job.repository.ts — JobRepository interface
 *
 * Defines the persistence contract for jobs. Application and service layers
 * depend on this interface (Dependency Inversion), not on a concrete store.
 * PostgreSQL, in-memory, or other backends implement the same surface.
 * =============================================================================
 */

import type { Job } from '../models/job';

/**
 * Repository contract for job persistence.
 * Implementations must durably store jobs for the lifetime of the process
 * (in-memory today; PostgreSQL in a later milestone).
 */
export interface JobRepository {
  /**
   * Persist a fully constructed job and return the stored record.
   * The caller owns job construction; the repository owns storage.
   */
  create(job: Job): Promise<Job>;
}
