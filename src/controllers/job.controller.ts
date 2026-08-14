/**
 * =============================================================================
 * src/controllers/job.controller.ts — HTTP adapter for job operations
 *
 * Translates HTTP requests into SchedulerService calls and maps results to
 * HTTP responses. Validation of required fields lives here at the delivery
 * boundary; business rules remain in the service and domain layers.
 * =============================================================================
 */

import type { Request, Response } from 'express';

import type { SchedulerService } from '../services/scheduler.service';

/** Expected shape of POST /jobs body after JSON parsing. */
interface CreateJobBody {
  type?: unknown;
  payload?: unknown;
  runAt?: unknown;
}

export class JobController {
  constructor(private readonly schedulerService: SchedulerService) {}

  /**
   * POST /jobs — validate input, delegate to SchedulerService, return 201.
   */
  createJob = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as CreateJobBody;

      const validationError = this.validateCreateJobBody(body);
      if (validationError) {
        res.status(400).json({ message: validationError });
        return;
      }

      const job = await this.schedulerService.createJob({
        type: body.type as string,
        payload: body.payload as Record<string, unknown>,
        runAt: new Date(body.runAt as string),
      });

      res.status(201).json({
        message: 'Job accepted',
        job,
      });
    } catch (error) {
      // Unexpected failures — no business logic; surface a generic server error.
      console.error('Failed to create job:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  };

  /**
   * Basic required-field validation only — no scheduling policy or auth yet.
   */
  private validateCreateJobBody(body: CreateJobBody): string | null {
    if (typeof body.type !== 'string' || body.type.trim().length === 0) {
      return 'Field "type" is required and must be a non-empty string';
    }

    if (body.payload === null || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
      return 'Field "payload" is required and must be an object';
    }

    if (typeof body.runAt !== 'string' || body.runAt.trim().length === 0) {
      return 'Field "runAt" is required and must be an ISO date string';
    }

    const runAt = new Date(body.runAt);
    if (Number.isNaN(runAt.getTime())) {
      return 'Field "runAt" must be a valid ISO date string';
    }

    return null;
  }
}
