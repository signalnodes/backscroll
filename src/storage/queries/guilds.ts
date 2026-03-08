import type { Kysely } from 'kysely';
import type { Database } from '../db.js';
import type { Guild, InsertGuild } from '../schema.js';

export async function upsertGuild(
  db: Kysely<Database>,
  guild: InsertGuild
): Promise<void> {
  await db
    .insertInto('guilds')
    .values(guild)
    .onConflict((oc) =>
      oc.column('id').doUpdateSet({
        name: guild.name,
        icon: guild.icon ?? null,
        owner_id: guild.owner_id ?? null,
        description: guild.description ?? null,
        member_count: guild.member_count ?? null,
        synced_at: new Date(),
      })
    )
    .execute();
}

export async function getGuild(
  db: Kysely<Database>,
  id: string
): Promise<Guild | null> {
  const row = await db
    .selectFrom('guilds')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();
  return row ?? null;
}

export async function listGuilds(db: Kysely<Database>): Promise<Guild[]> {
  return db.selectFrom('guilds').selectAll().orderBy('name', 'asc').execute();
}
