import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { seedDatabase } from './data/seed.js';
import { createApp } from './app.js';

async function startServer() {
  await connectDatabase();
  await seedDatabase();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[Server] SafeScan AI backend running at http://localhost:${env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
