import { loadServerConfig } from '@utkarsh/config';
import { runMigrations } from './index.js';

async function main() {
  const cfg = loadServerConfig();
  const res = await runMigrations(cfg.databaseUrl);
  console.log(JSON.stringify({ event: 'migrations_complete', ...res }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
