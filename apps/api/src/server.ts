import { Redis } from 'ioredis';
import { loadServerConfig } from '@utkarsh/config';
import { createPrismaClient } from '@utkarsh/db';
import { createApp } from './app.js';

async function main() {
  const config = loadServerConfig();
  const prisma = createPrismaClient(config.databaseUrl);
  const redis = new Redis(config.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  const app = createApp({ config, prisma, redis });

  const server = app.listen(config.appPort, () => {
    console.log(
      JSON.stringify({
        level: 'info',
        msg: 'utkarsh-api listening',
        port: config.appPort,
        env: config.nodeEnv,
      })
    );
  });

  const shutdown = async (signal: string) => {
    console.log(JSON.stringify({ level: 'info', msg: 'shutting down api', signal }));
    server.close(async () => {
      await redis.quit().catch(() => {});
      await prisma.$disconnect().catch(() => {});
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
