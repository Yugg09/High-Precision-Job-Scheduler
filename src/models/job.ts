/**
 * =============================================================================
 * src/models/job.ts — Job domain model
 *
 * Represents a schedulable unit of work. This file holds pure data shapes
 * with no Express, database, or queue dependencies — the domain stays isolated
 * from delivery and infrastructure layers.
 * =============================================================================
 */

/** Lifecycle states a job can occupy as it moves through the scheduler. */
export type JobStatus = 'scheduled';

/**
 * A Job is work the scheduler will execute at `runAt`.
 * `id` and timestamps are assigned when the job is accepted, not by the client.
 */
export interface Job {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  runAt: Date;
  status: JobStatus;
  createdAt: Date;
}

/**
 * Input required to create a new job — mirrors the HTTP body after validation
 * and parsing, but without server-generated fields (id, status, createdAt).
 */
export interface CreateJobInput {
  type: string;
  payload: Record<string, unknown>;
  runAt: Date;
}
