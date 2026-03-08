import pg from 'pg';
import { Kysely, PostgresDialect } from 'kysely';
import type {
  GuildTable,
  ChannelTable,
  UserTable,
  MessageTable,
  AttachmentTable,
  MessageMentionTable,
  SyncCursorTable,
} from './schema.js';

export interface Database {
  guilds: GuildTable;
  channels: ChannelTable;
  users: UserTable;
  messages: MessageTable;
  attachments: AttachmentTable;
  message_mentions: MessageMentionTable;
  sync_cursors: SyncCursorTable;
}

let _db: Kysely<Database> | null = null;

export function createDb(connectionString: string): Kysely<Database> {
  const pool = new pg.Pool({ connectionString });
  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
  });
}

export function getDb(connectionString: string): Kysely<Database> {
  if (!_db) {
    _db = createDb(connectionString);
  }
  return _db;
}

export async function closeDb(): Promise<void> {
  if (_db) {
    await _db.destroy();
    _db = null;
  }
}
