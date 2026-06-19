import process from 'node:process';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

// Load a local .env if present (Node >= 20.12). Real env vars still win.
const loadEnvFile = (process as unknown as { loadEnvFile?: () => void }).loadEnvFile;
if (typeof loadEnvFile === 'function') {
  try {
    loadEnvFile.call(process);
  } catch {
    /* no .env file — rely on the process environment */
  }
}

// Last-resort guards so a stray async rejection can't take the process down
// silently. Fix the source first; these keep a long-running server alive.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
});

const config = loadConfig();
const app = createApp(config);

app.listen(config.PORT, () => {
  console.log(`crypto-backend-starter listening on :${config.PORT}`);
});
