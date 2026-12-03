/**
 * Local development database without Docker or root:
 * downloads a PostgreSQL 17 binary and runs it on 127.0.0.1:5433 with its data
 * directory inside the project (git-ignored).
 *
 *   npx tsx scripts/dev-db.ts
 *
 * Production uses server/docker-compose.yml instead.
 */
import EmbeddedPostgres from 'embedded-postgres';
import path from 'path';

const DATA_DIR = path.resolve(__dirname, '..', '.pgdata');
const PORT = Number(process.env.DEV_DB_PORT ?? 5433);

async function main(): Promise<void> {
  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: true,
    // Arabic text needs a UTF-8 cluster (initdb defaults to SQL_ASCII under LC=C).
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });

  await pg.initialise();
  await pg.start();
  try {
    await pg.createDatabase('shifa_hims');
  } catch (error) {
    // Database already exists on a reused data directory.
    console.log('database shifa_hims already present');
  }

  console.log(`PostgreSQL ready on 127.0.0.1:${PORT} (data: ${DATA_DIR})`);
  console.log('DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/shifa_hims?schema=public"');

  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
