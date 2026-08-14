/**
 * =============================================================================
 * src/index.ts — application entry point
 *
 * This is intentionally minimal: it boots Express, loads environment variables,
 * and exposes a health check. Controllers, routes, DB, Redis clients, and
 * domain logic will be added in later steps — not here.
 * =============================================================================
 */

import 'dotenv/config';
import express, { type Express, type Request, type Response } from 'express';

const app: Express = express();
const port = Number(process.env.PORT) || 3000;

// Parse JSON request bodies (standard for REST APIs)
app.use(express.json());

/**
 * Liveness probe — used by Docker / load balancers to confirm the process is up.
 * Does not check DB or Redis yet; that belongs in a readiness probe later.
 */
app.get('/health', (_req: Request, res: Response): void => {
  res.status(200).json({ status: 'ok' });
});

app.listen(port, () => {
  // Bootstrap log until a structured logger is added later
  console.log(`Server listening on port ${port}`);
});
