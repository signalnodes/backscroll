import type { Command } from 'commander';
import chalk from 'chalk';
import { getConfig } from '../../config.js';
import { getDb } from '../../storage/db.js';
import { search, searchWithContext } from '../../search/fts.js';

function formatDate(d: Date | string): string {
  return new Date(d).toLocaleString();
}

export function registerSearch(program: Command): void {
  program
    .command('search <query>')
    .description('Full-text search across ingested messages')
    .option('--channel <id>', 'Filter by channel ID (repeatable)', collect, [])
    .option('--author <id>', 'Filter by author user ID')
    .option('--after <date>', 'Messages after date (YYYY-MM-DD or ISO8601)')
    .option('--before <date>', 'Messages before date (YYYY-MM-DD or ISO8601)')
    .option('--context <n>', 'Show N messages before/after each match', '0')
    .option('--limit <n>', 'Max results (default: 25)', '25')
    .option('--json', 'Output as JSON')
    .action(async (query: string, opts) => {
      const config = getConfig();
      const db = getDb(config.DATABASE_URL);

      try {
        const contextSize = parseInt(opts.context, 10);
        const limit = parseInt(opts.limit, 10);
        const after = opts.after ? new Date(opts.after) : undefined;
        const before = opts.before ? new Date(opts.before) : undefined;

        const searchOpts = {
          query,
          channelIds: opts.channel.length > 0 ? opts.channel : undefined,
          authorId: opts.author,
          after,
          before,
          limit,
        };

        if (contextSize > 0) {
          const results = await searchWithContext(db, searchOpts, contextSize);

          if (opts.json) {
            console.log(JSON.stringify(results, null, 2));
            return;
          }

          if (results.length === 0) {
            console.log('No results found.');
            return;
          }

          for (const { match, context } of results) {
            console.log(chalk.bold(`\n${'─'.repeat(60)}`));
            console.log(chalk.cyan(`Match`) + chalk.dim(` · #${match.channel_name} · ${match.author_username} · ${formatDate(match.created_at)}`));
            console.log(chalk.yellow(match.content));

            if (context.length > 1) {
              console.log(chalk.dim('\nContext:'));
              for (const msg of context) {
                if (msg.id === match.id) continue;
                const isAfter = new Date(msg.created_at) > new Date(match.created_at);
                const prefix = isAfter ? chalk.dim('  after │') : chalk.dim(' before │');
                console.log(`${prefix} ${msg.content.slice(0, 120)}`);
              }
            }
          }

          console.log(chalk.bold(`\n${'─'.repeat(60)}`));
          console.log(`${results.length} result(s)`);
        } else {
          const results = await search(db, searchOpts);

          if (opts.json) {
            console.log(JSON.stringify(results, null, 2));
            return;
          }

          if (results.length === 0) {
            console.log('No results found.');
            return;
          }

          for (const msg of results) {
            const header = chalk.dim(
              `#${msg.channel_name} · ${msg.author_username} · ${formatDate(msg.created_at)}`
            );
            console.log(`\n${header}`);
            console.log(msg.content);
          }

          console.log(chalk.dim(`\n${results.length} result(s)`));
        }
      } catch (err) {
        console.error(chalk.red('Search failed:'), err instanceof Error ? err.message : err);
        process.exit(1);
      } finally {
        await db.destroy();
      }
    });
}

function collect(val: string, prev: string[]): string[] {
  return [...prev, val];
}
