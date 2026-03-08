import type { Command } from 'commander';
import chalk from 'chalk';
import { getConfig } from '../../config.js';
import { getDb } from '../../storage/db.js';
import { exportMessages } from '../../export/stream.js';
import type { ExportFormat } from '../../export/formatter.js';

export function registerExport(program: Command): void {
  program
    .command('export')
    .description('Export messages to JSON or NDJSON')
    .option('--channel <id>', 'Filter by channel ID (repeatable)', collect, [])
    .option('--author <id>', 'Filter by author user ID')
    .option('--after <date>', 'Messages after date (YYYY-MM-DD or ISO8601)')
    .option('--before <date>', 'Messages before date (YYYY-MM-DD or ISO8601)')
    .option('--query <text>', 'Filter by full-text search query')
    .option('--format <fmt>', 'Output format: json or ndjson (default: ndjson)', 'ndjson')
    .option('--output <path>', 'Output file path (default: stdout)')
    .action(async (opts) => {
      const config = getConfig();
      const db = getDb(config.DATABASE_URL);

      try {
        const format = opts.format as ExportFormat;
        if (format !== 'json' && format !== 'ndjson') {
          console.error(chalk.red('Invalid format. Use: json or ndjson'));
          process.exit(1);
        }

        const count = await exportMessages(db, {
          channelIds: opts.channel.length > 0 ? opts.channel : undefined,
          authorId: opts.author,
          after: opts.after ? new Date(opts.after) : undefined,
          before: opts.before ? new Date(opts.before) : undefined,
          query: opts.query,
          format,
          outputPath: opts.output,
        });

        if (opts.output) {
          console.error(chalk.green(`Exported ${count} messages to ${opts.output}`));
        }
      } catch (err) {
        console.error(chalk.red('Export failed:'), err instanceof Error ? err.message : err);
        process.exit(1);
      } finally {
        await db.destroy();
      }
    });
}

function collect(val: string, prev: string[]): string[] {
  return [...prev, val];
}
