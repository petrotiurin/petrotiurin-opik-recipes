import * as path from 'node:path';
import * as dotenv from 'dotenv';

// Load the example's own .env, then the repo-root .env. dotenv never overrides
// variables already set, so values exported in the shell win over both files.
dotenv.config({
  path: [path.join(__dirname, '..', '.env'), path.join(__dirname, '..', '..', '.env')],
  quiet: true,
});

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
