import type { Kysely } from 'kysely';
import type { Database } from '../db.js';
import type { Channel, InsertChannel } from '../schema.js';

export async function upsertChannel(
  db: Kysely<Database>,
  channel: InsertChannel
): Promise<void> {
  await db
    .insertInto('channels')
    .values(channel)
    .onConflict((oc) =>
      oc.column('id').doUpdateSet({
        name: channel.name,
        topic: channel.topic ?? null,
        position: channel.position ?? null,
        parent_id: channel.parent_id ?? null,
        is_nsfw: channel.is_nsfw ?? false,
        synced_at: new Date(),
      })
    )
    .execute();
}

export async function getChannel(
  db: Kysely<Database>,
  id: string
): Promise<Channel | null> {
  const row = await db
    .selectFrom('channels')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();
  return row ?? null;
}

export async function listChannelsByGuild(
  db: Kysely<Database>,
  guildId: string
): Promise<Channel[]> {
  return db
    .selectFrom('channels')
    .selectAll()
    .where('guild_id', '=', guildId)
    .orderBy('position', 'asc')
    .execute();
}

export async function listSyncedChannels(
  db: Kysely<Database>
): Promise<Channel[]> {
  return db
    .selectFrom('channels')
    .innerJoin('sync_cursors', 'sync_cursors.channel_id', 'channels.id')
    .selectAll('channels')
    .execute();
}
