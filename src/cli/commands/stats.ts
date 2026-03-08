import type { Command } from 'commander';
import Table from 'cli-table3';
import chalk from 'chalk';
import { sql } from 'kysely';
import { getConfig } from '../../config.js';
import { getDb } from '../../storage/db.js';

export function registerStats(program: Command): void {
  program
    .command('stats')
    .description('Show message counts and basic analytics')
    .option('--guild <id>', 'Filter by guild ID')
    .option('--json', 'Output as JSON')
    .action(async (opts) => {
      const config = getConfig();
      const db = getDb(config.DATABASE_URL);

      try {
        // Total messages
        let totalQ = db
          .selectFrom('messages')
          .select(db.fn.countAll<number>().as('count'))
          .where('is_deleted', '=', false);

        // Date range
        let rangeQ = db
          .selectFrom('messages')
          .select([
            sql<Date>`min(created_at)`.as('oldest'),
            sql<Date>`max(created_at)`.as('newest'),
          ])
          .where('is_deleted', '=', false);

        if (opts.guild) {
          totalQ = totalQ
            .innerJoin('channels', 'channels.id', 'messages.channel_id')
            .where('channels.guild_id', '=', opts.guild) as typeof totalQ;

          rangeQ = rangeQ
            .innerJoin('channels', 'channels.id', 'messages.channel_id')
            .where('channels.guild_id', '=', opts.guild) as typeof rangeQ;
        }

        const [totalRow, rangeRow] = await Promise.all([
          totalQ.executeTakeFirst(),
          rangeQ.executeTakeFirst(),
        ]);

        // Top channels
        let topChannelsQ = db
          .selectFrom('messages')
          .innerJoin('channels', 'channels.id', 'messages.channel_id')
          .select([
            'channels.name as channel_name',
            'messages.channel_id',
            db.fn.countAll<number>().as('count'),
          ])
          .where('messages.is_deleted', '=', false)
          .groupBy(['messages.channel_id', 'channels.name'])
          .orderBy('count', 'desc')
          .limit(10);

        if (opts.guild) {
          topChannelsQ = topChannelsQ.where(
            'channels.guild_id',
            '=',
            opts.guild
          ) as typeof topChannelsQ;
        }

        // Top authors
        let topAuthorsQ = db
          .selectFrom('messages')
          .innerJoin('users', 'users.id', 'messages.author_id')
          .select([
            'users.username',
            'messages.author_id',
            db.fn.countAll<number>().as('count'),
          ])
          .where('messages.is_deleted', '=', false)
          .groupBy(['messages.author_id', 'users.username'])
          .orderBy('count', 'desc')
          .limit(10);

        if (opts.guild) {
          topAuthorsQ = topAuthorsQ
            .innerJoin('channels', 'channels.id', 'messages.channel_id')
            .where('channels.guild_id', '=', opts.guild) as typeof topAuthorsQ;
        }

        const [topChannels, topAuthors] = await Promise.all([
          topChannelsQ.execute(),
          topAuthorsQ.execute(),
        ]);

        const stats = {
          total_messages: Number(totalRow?.count ?? 0),
          oldest_message: rangeRow?.oldest ?? null,
          newest_message: rangeRow?.newest ?? null,
          top_channels: topChannels.map((r) => ({
            channel: r.channel_name,
            id: r.channel_id,
            count: Number(r.count),
          })),
          top_authors: topAuthors.map((r) => ({
            username: r.username,
            id: r.author_id,
            count: Number(r.count),
          })),
        };

        if (opts.json) {
          console.log(JSON.stringify(stats, null, 2));
          return;
        }

        console.log(chalk.bold('\nBackscroll Stats'));
        console.log(chalk.dim('─'.repeat(40)));
        console.log(`Total messages: ${chalk.cyan(stats.total_messages.toLocaleString())}`);
        if (stats.oldest_message) {
          console.log(`Date range:     ${new Date(stats.oldest_message).toLocaleDateString()} → ${new Date(stats.newest_message!).toLocaleDateString()}`);
        }

        if (topChannels.length > 0) {
          console.log(chalk.bold('\nTop Channels'));
          const chanTable = new Table({
            head: ['Channel', 'Messages'],
            style: { head: ['cyan'] },
          });
          for (const r of topChannels) {
            chanTable.push([`#${r.channel_name}`, Number(r.count).toLocaleString()]);
          }
          console.log(chanTable.toString());
        }

        if (topAuthors.length > 0) {
          console.log(chalk.bold('\nTop Authors'));
          const authTable = new Table({
            head: ['Username', 'Messages'],
            style: { head: ['cyan'] },
          });
          for (const r of topAuthors) {
            authTable.push([r.username, Number(r.count).toLocaleString()]);
          }
          console.log(authTable.toString());
        }
      } catch (err) {
        console.error(chalk.red('Stats failed:'), err instanceof Error ? err.message : err);
        process.exit(1);
      } finally {
        await db.destroy();
      }
    });
}
