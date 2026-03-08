import type { Command } from 'commander';
import Table from 'cli-table3';
import chalk from 'chalk';
import { getConfig } from '../../config.js';
import { createClient } from '../../discord/client.js';
import { ChannelType } from '../../discord/types.js';

const TEXT_TYPES = new Set([
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.GuildForum,
]);

const TYPE_NAMES: Record<number, string> = {
  [ChannelType.GuildText]: 'text',
  [ChannelType.DM]: 'dm',
  [ChannelType.GuildVoice]: 'voice',
  [ChannelType.GroupDM]: 'group-dm',
  [ChannelType.GuildCategory]: 'category',
  [ChannelType.GuildAnnouncement]: 'announcement',
  [ChannelType.AnnouncementThread]: 'thread',
  [ChannelType.PublicThread]: 'thread',
  [ChannelType.PrivateThread]: 'thread',
  [ChannelType.GuildStageVoice]: 'stage',
  [ChannelType.GuildForum]: 'forum',
};

export function registerChannels(program: Command): void {
  program
    .command('channels <guild-id>')
    .description('List channels in a guild')
    .option('--type <type>', 'Filter by type: text, voice, all (default: text)', 'text')
    .option('--json', 'Output as JSON')
    .action(async (guildId: string, opts) => {
      const config = getConfig();
      const client = createClient(config.DISCORD_BOT_TOKEN);

      try {
        let channels = await client.getGuildChannels(guildId);

        if (opts.type === 'text') {
          channels = channels.filter((c) => TEXT_TYPES.has(c.type as 0 | 5 | 15));
        } else if (opts.type === 'voice') {
          channels = channels.filter((c) => c.type === ChannelType.GuildVoice);
        }

        // Sort by position
        channels.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

        if (opts.json) {
          console.log(JSON.stringify(channels, null, 2));
          return;
        }

        if (channels.length === 0) {
          console.log('No channels found.');
          return;
        }

        const table = new Table({
          head: ['ID', 'Name', 'Type', 'Topic'],
          style: { head: ['cyan'] },
          colWidths: [20, 25, 14, 40],
        });

        for (const c of channels) {
          const typeName = TYPE_NAMES[c.type] ?? String(c.type);
          const topic = c.topic
            ? c.topic.length > 38
              ? c.topic.slice(0, 35) + '...'
              : c.topic
            : chalk.dim('—');
          table.push([c.id, c.name ?? '?', typeName, topic]);
        }

        console.log(table.toString());
        console.log(`\n${channels.length} channel(s)`);
      } catch (err) {
        console.error('Failed to fetch channels:', err instanceof Error ? err.message : err);
        process.exit(1);
      }
    });
}
