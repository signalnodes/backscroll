import type { Kysely } from 'kysely';
import type { Database } from '../db.js';
import type { InsertMessageMention } from '../schema.js';

export async function insertMentions(
  db: Kysely<Database>,
  mentions: InsertMessageMention[]
): Promise<void> {
  if (mentions.length === 0) return;
  await db
    .insertInto('message_mentions')
    .values(mentions)
    .onConflict((oc) =>
      oc.columns(['message_id', 'user_id']).doNothing()
    )
    .execute();
}
