import type { Command } from 'commander';
import Table from 'cli-table3';
import chalk from 'chalk';
import { getConfig } from '../../config.js';
import { getDb } from '../../storage/db.js';
import { listCursors } from '../../storage/queries/sync-cursors.js';

const STATUS_COLORS: Record<string, (s: string) => string> = {
  pending: chalk.dim,
  backfilling: chalk.yellow,
  backfill_complete: chalk.green,
  syncing: chalk.cyan,
  error: chalk.red,
};

export function registerStatus(program: Command): void {
  program
    .command('status')
    .description('Show sync status for all tracked channels')
    .option('--guild <id>', 'Filter by guild ID')
    .option('--json', 'Output as JSON')
    .action(async (opts) => {
      const config = getConfig();
      const db = getDb(config.DATABASE_URL);

      try {
        const cursors = await listCursors(db, opts.guild);

        if (opts.json) {
          console.log(JSON.stringify(cursors, null, 2));
          return;
        }

        if (cursors.length === 0) {
          console.log('No channels tracked yet. Run: backscroll sync --guild <id>');
          return;
        }

        const table = new Table({
          head: ['Channel', 'Status', 'Messages', 'Last Updated'],
          style: { head: ['cyan'] },
          colWidths: [25, 18, 12, 22],
        });

        for (const c of cursors) {
          const colorFn = STATUS_COLORS[c.status] ?? ((s: string) => s);
          const updated = c.updated_at
            ? new Date(c.updated_at).toLocaleString()
            : '—';
          table.push([
            `#${c.channel_name}`,
            colorFn(c.status),
            c.total_fetched.toLocaleString(),
            updated,
          ]);
        }

        console.log(table.toString());

        if (cursors.some((c) => c.status === 'error')) {
          console.log(chalk.yellow('\nChannels with errors:'));
          for (const c of cursors.filter((c) => c.status === 'error')) {
            console.log(`  #${c.channel_name}: ${c.last_error}`);
          }
        }
      } catch (err) {
        console.error('Failed to fetch status:', err instanceof Error ? err.message : err);
        process.exit(1);
      } finally {
        await db.destroy();
      }
    });
}
