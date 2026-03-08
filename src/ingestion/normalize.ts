import type {
  DiscordGuild,
  DiscordChannel,
  DiscordUser,
  DiscordMessage,
} from '../discord/types.js';
import type {
  InsertGuild,
  InsertChannel,
  InsertUser,
  InsertMessage,
  InsertAttachment,
  InsertMessageMention,
} from '../storage/schema.js';

export function normalizeGuild(g: DiscordGuild): InsertGuild {
  return {
    id: g.id,
    name: g.name,
    icon: g.icon ?? null,
    owner_id: g.owner_id ?? null,
    description: g.description ?? null,
    member_count: g.approximate_member_count ?? null,
    synced_at: new Date(),
  };
}

export function normalizeChannel(
  c: DiscordChannel,
  guildId: string
): InsertChannel {
  return {
    id: c.id,
    guild_id: guildId,
    name: c.name ?? '',
    type: c.type,
    topic: c.topic ?? null,
    position: c.position ?? null,
    parent_id: c.parent_id ?? null,
    is_nsfw: c.nsfw ?? false,
    synced_at: new Date(),
  };
}

export function normalizeUser(u: DiscordUser): InsertUser {
  return {
    id: u.id,
    username: u.username,
    discriminator: u.discriminator !== '0' ? u.discriminator : null,
    display_name: u.global_name ?? null,
    avatar: u.avatar ?? null,
    is_bot: u.bot ?? false,
  };
}

export function normalizeMessage(m: DiscordMessage): InsertMessage {
  return {
    id: m.id,
    channel_id: m.channel_id,
    author_id: m.author.id,
    content: m.content ?? '',
    type: m.type,
    edited_timestamp: m.edited_timestamp
      ? new Date(m.edited_timestamp)
      : null,
    is_pinned: m.pinned ?? false,
    is_deleted: false,
    reference_id: m.message_reference?.message_id ?? null,
    created_at: new Date(m.timestamp),
  };
}

export function normalizeAttachments(
  m: DiscordMessage
): InsertAttachment[] {
  return m.attachments.map((a) => ({
    id: a.id,
    message_id: m.id,
    filename: a.filename,
    url: a.url,
    proxy_url: a.proxy_url ?? null,
    size: a.size,
    content_type: a.content_type ?? null,
    width: a.width ?? null,
    height: a.height ?? null,
  }));
}

export function normalizeMentions(
  m: DiscordMessage
): InsertMessageMention[] {
  return m.mentions.map((u) => ({
    message_id: m.id,
    user_id: u.id,
  }));
}

export interface NormalizedBatch {
  users: InsertUser[];
  messages: InsertMessage[];
  attachments: InsertAttachment[];
  mentions: InsertMessageMention[];
}

export function normalizeBatch(messages: DiscordMessage[]): NormalizedBatch {
  const userMap = new Map<string, InsertUser>();
  const normalizedMessages: InsertMessage[] = [];
  const attachments: InsertAttachment[] = [];
  const mentions: InsertMessageMention[] = [];

  for (const m of messages) {
    userMap.set(m.author.id, normalizeUser(m.author));
    for (const u of m.mentions) {
      userMap.set(u.id, normalizeUser(u));
    }

    normalizedMessages.push(normalizeMessage(m));
    attachments.push(...normalizeAttachments(m));
    mentions.push(...normalizeMentions(m));
  }

  return {
    users: Array.from(userMap.values()),
    messages: normalizedMessages,
    attachments,
    mentions,
  };
}
