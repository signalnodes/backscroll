import { Command } from 'commander';
import { registerInit } from './commands/init.js';
import { registerAuth } from './commands/auth.js';
import { registerGuilds } from './commands/guilds.js';
import { registerChannels } from './commands/channels.js';
import { registerSync } from './commands/sync.js';
import { registerStatus } from './commands/status.js';
import { registerSearch } from './commands/search.js';
import { registerExport } from './commands/export.js';
import { registerStats } from './commands/stats.js';

export function createProgram(): Command {
  const program = new Command();

  program
    .name('backscroll')
    .description(
      'Postgres-backed Discord ingestion and retrieval stack for search, analysis, and downstream AI workflows.'
    )
    .version('0.1.0');

  registerInit(program);
  registerAuth(program);
  registerGuilds(program);
  registerChannels(program);
  registerSync(program);
  registerStatus(program);
  registerSearch(program);
  registerExport(program);
  registerStats(program);

  return program;
}
