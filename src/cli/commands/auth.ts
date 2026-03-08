import type { Command } from 'commander';
import chalk from 'chalk';
import { getConfig } from '../../config.js';
import { createClient } from '../../discord/client.js';

export function registerAuth(program: Command): void {
  program
    .command('auth')
    .description('Validate Discord bot token and show bot identity')
    .action(async () => {
      const config = getConfig();
      const client = createClient(config.DISCORD_BOT_TOKEN);

      try {
        const user = await client.getCurrentUser();
        const tag = user.discriminator && user.discriminator !== '0'
          ? `${user.username}#${user.discriminator}`
          : user.username;
        console.log(chalk.green('Authenticated as:'), tag);
        if (user.bot) {
          console.log(chalk.dim('  (bot account)'));
        }
      } catch (err) {
        console.error(chalk.red('Authentication failed.'));
        console.error('Check that DISCORD_BOT_TOKEN is set correctly in .env');
        process.exit(1);
      }
    });
}
