import type { Kysely } from 'kysely';
import type { Database } from '../db.js';
import type { InsertUser } from '../schema.js';

export async function upsertUser(
  db: Kysely<Database>,
  user: InsertUser
): Promise<void> {
  await db
    .insertInto('users')
    .values(user)
    .onConflict((oc) =>
      oc.column('id').doUpdateSet({
        username: user.username,
        discriminator: user.discriminator ?? null,
        display_name: user.display_name ?? null,
        avatar: user.avatar ?? null,
        is_bot: user.is_bot ?? false,
        updated_at: new Date(),
      })
    )
    .execute();
}

export async function upsertUsers(
  db: Kysely<Database>,
  users: InsertUser[]
): Promise<void> {
  if (users.length === 0) return;
  await db
    .insertInto('users')
    .values(users)
    .onConflict((oc) =>
      oc.column('id').doUpdateSet((eb) => ({
        username: eb.ref('excluded.username'),
        discriminator: eb.ref('excluded.discriminator'),
        display_name: eb.ref('excluded.display_name'),
        avatar: eb.ref('excluded.avatar'),
        is_bot: eb.ref('excluded.is_bot'),
        updated_at: new Date(),
      }))
    )
    .execute();
}
