// =============================================================================
// RePlate — Vercel Serverless Entry Point
// This file wraps the existing Express app for Vercel deployment.
// Vercel routes /api/* here via vercel.json rewrites.
// The Express app itself (backend/app.ts) is not modified.
// =============================================================================

import { createApiApp } from '../backend/app.js';

// createApiApp() returns the configured Express app instance.
// Vercel expects a default export that is a Node.js http.RequestListener.
// Express apps implement that interface directly.
export default createApiApp();
