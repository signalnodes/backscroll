import type { ColumnType, Generated, Selectable, Insertable } from 'kysely';

// Snowflake IDs come from Discord as strings but we store as bigint.
// Kysely uses string representation for bigint columns.
export type Snowflake = string;

export interface GuildTable {
  id: Snowflake;
  name: string;
  icon: string | null;
  owner_id: Snowflake | null;
  description: string | null;
  member_count: number | null;
  synced_at: Date | null;
  created_at: ColumnType<Date, Date | undefined, never>;
}

export interface ChannelTable {
  id: Snowflake;
  guild_id: Snowflake;
  name: string;
  type: number;
  topic: string | null;
  position: number | null;
  parent_id: Snowflake | null;
  is_nsfw: ColumnType<boolean, boolean | undefined, boolean>;
  synced_at: Date | null;
  created_at: ColumnType<Date, Date | undefined, never>;
}

export interface UserTable {
  id: Snowflake;
  username: string;
  discriminator: string | null;
  display_name: string | null;
  avatar: string | null;
  is_bot: ColumnType<boolean, boolean | undefined, boolean>;
  updated_at: ColumnType<Date, Date | undefined, Date>;
  created_at: ColumnType<Date, Date | undefined, never>;
}

export interface MessageTable {
  id: Snowflake;
  channel_id: Snowflake;
  author_id: Snowflake;
  content: string;
  type: number;
  edited_timestamp: Date | null;
  is_pinned: ColumnType<boolean, boolean | undefined, boolean>;
  is_deleted: ColumnType<boolean, boolean | undefined, boolean>;
  reference_id: Snowflake | null;
  created_at: Date;
  search_vector: ColumnType<string, never, never>; // generated column, read-only
}

export interface AttachmentTable {
  id: Snowflake;
  message_id: Snowflake;
  filename: string;
  url: string;
  proxy_url: string | null;
  size: number | null;
  content_type: string | null;
  width: number | null;
  height: number | null;
  created_at: ColumnType<Date, Date | undefined, never>;
}

export interface MessageMentionTable {
  message_id: Snowflake;
  user_id: Snowflake;
}

export type SyncStatus =
  | 'pending'
  | 'backfilling'
  | 'backfill_complete'
  | 'syncing'
  | 'error';

export interface SyncCursorTable {
  channel_id: Snowflake;
  oldest_message_id: Snowflake | null;
  newest_message_id: Snowflake | null;
  status: SyncStatus;
  total_fetched: ColumnType<number, number | undefined, number>;
  last_error: string | null;
  backfill_complete: ColumnType<boolean, boolean | undefined, boolean>;
  started_at: Date | null;
  updated_at: ColumnType<Date, Date | undefined, Date>;
}

// Convenience selectable types
export type Guild = Selectable<GuildTable>;
export type Channel = Selectable<ChannelTable>;
export type User = Selectable<UserTable>;
export type Message = Selectable<MessageTable>;
export type Attachment = Selectable<AttachmentTable>;
export type MessageMention = Selectable<MessageMentionTable>;
export type SyncCursor = Selectable<SyncCursorTable>;

// Insert types
export type InsertGuild = Insertable<GuildTable>;
export type InsertChannel = Insertable<ChannelTable>;
export type InsertUser = Insertable<UserTable>;
export type InsertMessage = Insertable<MessageTable>;
export type InsertAttachment = Insertable<AttachmentTable>;
export type InsertMessageMention = Insertable<MessageMentionTable>;
