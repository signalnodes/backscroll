import type { Kysely } from 'kysely';
import type { Database } from '../db.js';
import type { InsertAttachment } from '../schema.js';

export async function insertAttachments(
  db: Kysely<Database>,
  attachments: InsertAttachment[]
): Promise<void> {
  if (attachments.length === 0) return;
  await db
    .insertInto('attachments')
    .values(attachments)
    .onConflict((oc) => oc.column('id').doNothing())
    .execute();
}
