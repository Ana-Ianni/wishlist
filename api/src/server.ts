import { PrismaClient } from '@prisma/client';
import { buildApp } from './app.js';
import { loadEnv } from './env.js';

try {
  process.loadEnvFile('.env');
} catch {
  // Sin api/.env: se usan las variables del entorno.
}

const env = loadEnv();
const db = new PrismaClient();
const app = await buildApp({ env, db });

const close = async () => {
  await app.close();
  await db.$disconnect();
  process.exit(0);
};
process.on('SIGINT', close);
process.on('SIGTERM', close);

await app.listen({ port: env.API_PORT ?? env.PORT, host: '0.0.0.0' });
