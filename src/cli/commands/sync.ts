import type { Command } from 'commander';
import chalk from 'chalk';
import { getConfig } from '../../config.js';
import { getDb } from '../../storage/db.js';
import { createClient } from '../../discord/client.js';
import { syncChannels } from '../../ingestion/sync.js';
import { upsertGuild } from '../../storage/queries/guilds.js';
import { upsertChannel } from '../../storage/queries/channels.js';
import { listSyncedChannels } from '../../storage/queries/channels.js';
import { normalizeGuild, normalizeChannel } from '../../ingestion/normalize.js';
import type { SyncProgressEvent } from '../../ingestion/sync.js';

export function registerSync(program: Command): void {
  program
    .command('sync [channel-ids...]')
    .description('Sync message history for channels (backfill or incremental)')
    .option('--guild <id>', 'Sync all text channels in a guild')
    .option('--full', 'Force full re-backfill even if already complete')
    .option('--concurrency <n>', 'Parallel channels (default: 3)', '3')
    .option('--dry-run', 'Show what would be synced without fetching')
    .action(async (channelIds: string[], opts) => {
      const config = getConfig();
      const db = getDb(config.DATABASE_URL);
      const client = createClient(config.DISCORD_BOT_TOKEN);

      try {
        let targetChannelIds: string[] = channelIds;

        if (opts.guild) {
          // Fetch and upsert guild metadata
          const guild = await client.getGuild(opts.guild);
          await upsertGuild(db, normalizeGuild(guild));

          // Fetch all text channels in the guild
          const allChannels = await client.getGuildChannels(opts.guild);
          const textChannels = allChannels.filter((c) => c.type === 0 || c.type === 5);

          for (const ch of textChannels) {
            await upsertChannel(db, normalizeChannel(ch, opts.guild));
          }

          targetChannelIds = textChannels.map((c) => c.id);
        } else if (channelIds.length === 0) {
          // No args: incremental sync of all previously synced channels
          const synced = await listSyncedChannels(db);
          targetChannelIds = synced.map((c) => c.id);

          if (targetChannelIds.length === 0) {
            console.log('No previously synced channels found.');
            console.log('Run: backscroll sync --guild <id>  or  backscroll sync <channel-id>');
            process.exit(0);
          }
        }

        if (opts.dryRun) {
          console.log(chalk.cyan('Dry run — channels that would be synced:'));
          for (const id of targetChannelIds) {
            console.log(`  ${id}`);
          }
          console.log(`\n${targetChannelIds.length} channel(s)`);
          return;
        }

        if (targetChannelIds.length === 0) {
          console.log('No channels to sync. Provide channel IDs, --guild, or run without args to incremental-sync all.');
          process.exit(0);
        }

        const concurrency = parseInt(opts.concurrency, 10);
        const startTime = Date.now();

        console.log(
          chalk.cyan(`Syncing ${targetChannelIds.length} channel(s) (concurrency: ${concurrency})...\n`)
        );

        const channelProgress: Map<string, number> = new Map();

        const results = await syncChannels(db, client, {
          channelIds: targetChannelIds,
          concurrency,
          force: opts.full,
          onProgress: (_channelId: string, event: SyncProgressEvent) => {
            const id = event.channelId;
            if (event.type === 'start') {
              console.log(
                chalk.dim(`[${id}]`),
                `Starting ${event.mode} sync...`
              );
            } else if (event.type === 'batch') {
              channelProgress.set(id, event.totalFetched ?? 0);
              process.stdout.write(
                `\r${chalk.dim(`[${id}]`)} ${event.totalFetched} messages fetched`
              );
            } else if (event.type === 'complete') {
              process.stdout.write('\n');
              console.log(
                chalk.green(`[${id}]`),
                `Done. ${event.totalFetched} new messages (${event.mode})`
              );
            } else if (event.type === 'error') {
              process.stdout.write('\n');
              console.error(
                chalk.red(`[${id}]`),
                `Error: ${event.error}`
              );
            }
          },
        });

        const duration = ((Date.now() - startTime) / 1000).toFixed(1);
        const total = results.reduce((s, r) => s + r.fetched, 0);
        const failed = results.filter((r) => !r.success);

        console.log(`\n${'─'.repeat(50)}`);
        console.log(
          chalk.bold('Sync complete'),
          `| ${results.length} channel(s) | ${total} messages | ${duration}s`
        );
        if (failed.length > 0) {
          console.log(chalk.yellow(`${failed.length} channel(s) had errors:`));
          for (const f of failed) {
            console.log(`  ${f.channelId}: ${f.error}`);
          }
        }
      } catch (err) {
        console.error(chalk.red('Sync failed:'), err instanceof Error ? err.message : err);
        process.exit(1);
      } finally {
        await db.destroy();
      }
    });
}
