import type { Command } from 'commander';
import chalk from 'chalk';
import { sql } from 'kysely';
import { getConfig } from '../../config.js';
import { createDb } from '../../storage/db.js';
import { runMigrations } from '../../storage/migrate.js';

export function registerInit(program: Command): void {
  program
    .command('init')
    .description('Initialize the database and run migrations')
    .option('--migrate-only', 'Run migrations without printing connection info')
    .action(async (opts) => {
      const config = getConfig();
      const db = createDb(config.DATABASE_URL);

      try {
        if (!opts.migrateOnly) {
          process.stdout.write('Connecting to Postgres... ');
          await sql`SELECT 1`.execute(db);
          console.log(chalk.green('OK'));
        }

        console.log('Running migrations...');
        await runMigrations(db);
        console.log(chalk.green('Database ready.'));
      } catch (err) {
        console.error(chalk.red('Init failed:'), err instanceof Error ? err.message : err);
        process.exit(1);
      } finally {
        await db.destroy();
      }
    });
}
