import type { Kysely } from 'kysely';
import { sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // guilds
  await db.schema
    .createTable('guilds')
    .ifNotExists()
    .addColumn('id', 'bigint', (c) => c.primaryKey())
    .addColumn('name', 'text', (c) => c.notNull())
    .addColumn('icon', 'text')
    .addColumn('owner_id', 'bigint')
    .addColumn('description', 'text')
    .addColumn('member_count', 'integer')
    .addColumn('synced_at', 'timestamptz')
    .addColumn('created_at', 'timestamptz', (c) =>
      c.notNull().defaultTo(sql`now()`)
    )
    .execute();

  // channels
  await db.schema
    .createTable('channels')
    .ifNotExists()
    .addColumn('id', 'bigint', (c) => c.primaryKey())
    .addColumn('guild_id', 'bigint', (c) =>
      c.notNull().references('guilds.id')
    )
    .addColumn('name', 'text', (c) => c.notNull())
    .addColumn('type', 'smallint', (c) => c.notNull())
    .addColumn('topic', 'text')
    .addColumn('position', 'integer')
    .addColumn('parent_id', 'bigint')
    .addColumn('is_nsfw', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('synced_at', 'timestamptz')
    .addColumn('created_at', 'timestamptz', (c) =>
      c.notNull().defaultTo(sql`now()`)
    )
    .execute();

  await db.schema
    .createIndex('idx_channels_guild_id')
    .ifNotExists()
    .on('channels')
    .column('guild_id')
    .execute();

  // users
  await db.schema
    .createTable('users')
    .ifNotExists()
    .addColumn('id', 'bigint', (c) => c.primaryKey())
    .addColumn('username', 'text', (c) => c.notNull())
    .addColumn('discriminator', 'text')
    .addColumn('display_name', 'text')
    .addColumn('avatar', 'text')
    .addColumn('is_bot', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('updated_at', 'timestamptz', (c) =>
      c.notNull().defaultTo(sql`now()`)
    )
    .addColumn('created_at', 'timestamptz', (c) =>
      c.notNull().defaultTo(sql`now()`)
    )
    .execute();

  // messages (search_vector is a generated stored column — must use raw SQL)
  await sql`
    CREATE TABLE IF NOT EXISTS messages (
      id                BIGINT PRIMARY KEY,
      channel_id        BIGINT NOT NULL REFERENCES channels(id),
      author_id         BIGINT NOT NULL REFERENCES users(id),
      content           TEXT NOT NULL DEFAULT '',
      type              SMALLINT NOT NULL DEFAULT 0,
      edited_timestamp  TIMESTAMPTZ,
      is_pinned         BOOLEAN NOT NULL DEFAULT false,
      is_deleted        BOOLEAN NOT NULL DEFAULT false,
      reference_id      BIGINT,
      created_at        TIMESTAMPTZ NOT NULL,
      search_vector     TSVECTOR GENERATED ALWAYS AS (to_tsvector('english', content)) STORED
    )
  `.execute(db);

  await sql`CREATE INDEX IF NOT EXISTS idx_messages_search ON messages USING GIN(search_vector)`.execute(db);
  await sql`CREATE INDEX IF NOT EXISTS idx_messages_channel_created ON messages(channel_id, created_at)`.execute(db);
  await sql`CREATE INDEX IF NOT EXISTS idx_messages_author_created ON messages(author_id, created_at)`.execute(db);
  await sql`CREATE INDEX IF NOT EXISTS idx_messages_channel_id_cursor ON messages(channel_id, id)`.execute(db);
  await sql`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at)`.execute(db);

  // attachments
  await db.schema
    .createTable('attachments')
    .ifNotExists()
    .addColumn('id', 'bigint', (c) => c.primaryKey())
    .addColumn('message_id', 'bigint', (c) =>
      c.notNull().references('messages.id')
    )
    .addColumn('filename', 'text', (c) => c.notNull())
    .addColumn('url', 'text', (c) => c.notNull())
    .addColumn('proxy_url', 'text')
    .addColumn('size', 'integer')
    .addColumn('content_type', 'text')
    .addColumn('width', 'integer')
    .addColumn('height', 'integer')
    .addColumn('created_at', 'timestamptz', (c) =>
      c.notNull().defaultTo(sql`now()`)
    )
    .execute();

  await db.schema
    .createIndex('idx_attachments_message_id')
    .ifNotExists()
    .on('attachments')
    .column('message_id')
    .execute();

  // message_mentions
  await db.schema
    .createTable('message_mentions')
    .ifNotExists()
    .addColumn('message_id', 'bigint', (c) =>
      c.notNull().references('messages.id')
    )
    .addColumn('user_id', 'bigint', (c) => c.notNull().references('users.id'))
    .addPrimaryKeyConstraint('pk_message_mentions', ['message_id', 'user_id'])
    .execute();

  await db.schema
    .createIndex('idx_message_mentions_user_id')
    .ifNotExists()
    .on('message_mentions')
    .column('user_id')
    .execute();

  // sync_cursors
  await db.schema
    .createTable('sync_cursors')
    .ifNotExists()
    .addColumn('channel_id', 'bigint', (c) =>
      c.primaryKey().references('channels.id')
    )
    .addColumn('oldest_message_id', 'bigint')
    .addColumn('newest_message_id', 'bigint')
    .addColumn('status', 'text', (c) => c.notNull().defaultTo('pending'))
    .addColumn('total_fetched', 'integer', (c) => c.notNull().defaultTo(0))
    .addColumn('last_error', 'text')
    .addColumn('backfill_complete', 'boolean', (c) =>
      c.notNull().defaultTo(false)
    )
    .addColumn('started_at', 'timestamptz')
    .addColumn('updated_at', 'timestamptz', (c) =>
      c.notNull().defaultTo(sql`now()`)
    )
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('sync_cursors').ifExists().execute();
  await db.schema.dropTable('message_mentions').ifExists().execute();
  await db.schema.dropTable('attachments').ifExists().execute();
  await db.schema.dropTable('messages').ifExists().execute();
  await db.schema.dropTable('users').ifExists().execute();
  await db.schema.dropTable('channels').ifExists().execute();
  await db.schema.dropTable('guilds').ifExists().execute();
}
