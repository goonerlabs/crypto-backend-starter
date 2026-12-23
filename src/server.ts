import process from 'node:process';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

loadLocalEnvFile();

// There is no `uncaughtException` handler on purpose. Node then prints the error
// and exits with a failure code, so the process manager restarts the server.
const config = loadConfig();
createApp(config).listen(config.PORT, () => {
  console.log(`crypto-backend-starter listening on :${config.PORT}`);
});

/** Real environment variables win over the `.env` file. */
function loadLocalEnvFile(): void {
  try {
    process.loadEnvFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}
