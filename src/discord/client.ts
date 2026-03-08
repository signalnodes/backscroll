import { REST } from '@discordjs/rest';
import { Routes } from 'discord-api-types/v10';
import type { DiscordUser, DiscordGuild, DiscordChannel, DiscordMessage } from './types.js';

export class DiscordClient {
  private rest: REST;

  constructor(token: string) {
    this.rest = new REST({ version: '10' }).setToken(token);
  }

  async getCurrentUser(): Promise<DiscordUser> {
    return this.rest.get(Routes.user()) as Promise<DiscordUser>;
  }

  async getGuilds(): Promise<DiscordGuild[]> {
    return this.rest.get(Routes.userGuilds()) as Promise<DiscordGuild[]>;
  }

  async getGuild(guildId: string): Promise<DiscordGuild> {
    const route = Routes.guild(guildId);
    return this.rest.get(
      `${route}?with_counts=true` as typeof route
    ) as Promise<DiscordGuild>;
  }

  async getGuildChannels(guildId: string): Promise<DiscordChannel[]> {
    return this.rest.get(
      Routes.guildChannels(guildId)
    ) as Promise<DiscordChannel[]>;
  }

  async getChannel(channelId: string): Promise<DiscordChannel> {
    return this.rest.get(
      Routes.channel(channelId)
    ) as Promise<DiscordChannel>;
  }

  async getMessages(
    channelId: string,
    opts: { before?: string; after?: string; limit?: number } = {}
  ): Promise<DiscordMessage[]> {
    const params = new URLSearchParams();
    params.set('limit', String(opts.limit ?? 100));
    if (opts.before) params.set('before', opts.before);
    if (opts.after) params.set('after', opts.after);

    return this.rest.get(
      `${Routes.channelMessages(channelId)}?${params.toString()}`
    ) as Promise<DiscordMessage[]>;
  }
}

export function createClient(token: string): DiscordClient {
  return new DiscordClient(token);
}
