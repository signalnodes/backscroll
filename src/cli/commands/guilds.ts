import type { Command } from 'commander';
import Table from 'cli-table3';
import { getConfig } from '../../config.js';
import { createClient } from '../../discord/client.js';

export function registerGuilds(program: Command): void {
  program
    .command('guilds')
    .description('List guilds (servers) the bot has access to')
    .option('--json', 'Output as JSON')
    .action(async (opts) => {
      const config = getConfig();
      const client = createClient(config.DISCORD_BOT_TOKEN);

      try {
        const guilds = await client.getGuilds();

        if (opts.json) {
          console.log(JSON.stringify(guilds, null, 2));
          return;
        }

        if (guilds.length === 0) {
          console.log('No guilds found. Make sure the bot is added to at least one server.');
          return;
        }

        const table = new Table({
          head: ['ID', 'Name'],
          style: { head: ['cyan'] },
        });

        for (const g of guilds) {
          table.push([g.id, g.name]);
        }

        console.log(table.toString());
        console.log(`\n${guilds.length} guild(s)`);
      } catch (err) {
        console.error('Failed to fetch guilds:', err instanceof Error ? err.message : err);
        process.exit(1);
      }
    });
}
