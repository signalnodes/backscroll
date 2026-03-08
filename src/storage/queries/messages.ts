import { sql } from 'kysely';
import type { Kysely } from 'kysely';
import type { Database } from '../db.js';
import type { InsertMessage, Message } from '../schema.js';

export async function insertMessages(
  db: Kysely<Database>,
  messages: InsertMessage[]
): Promise<number> {
  if (messages.length === 0) return 0;
  const result = await db
    .insertInto('messages')
    .values(messages)
    .onConflict((oc) => oc.column('id').doNothing())
    .executeTakeFirst();
  return Number(result.numInsertedOrUpdatedRows ?? 0);
}

export interface SearchOptions {
  query: string;
  channelIds?: string[];
  authorId?: string;
  after?: Date;
  before?: Date;
  limit?: number;
  offset?: number;
}

export interface SearchResult extends Message {
  rank: number;
  author_username: string;
  channel_name: string;
}

export async function searchMessages(
  db: Kysely<Database>,
  opts: SearchOptions
): Promise<SearchResult[]> {
  const limit = opts.limit ?? 25;
  const offset = opts.offset ?? 0;

  let q = db
    .selectFrom('messages')
    .innerJoin('users', 'users.id', 'messages.author_id')
    .innerJoin('channels', 'channels.id', 'messages.channel_id')
    .select([
      'messages.id',
      'messages.channel_id',
      'messages.author_id',
      'messages.content',
      'messages.type',
      'messages.edited_timestamp',
      'messages.is_pinned',
      'messages.is_deleted',
      'messages.reference_id',
      'messages.created_at',
      'messages.search_vector',
      'users.username as author_username',
      'channels.name as channel_name',
      sql<number>`ts_rank(messages.search_vector, plainto_tsquery('english', ${opts.query}))`.as(
        'rank'
      ),
    ])
    .where(
      sql<boolean>`messages.search_vector @@ plainto_tsquery('english', ${opts.query})`
    )
    .where('messages.is_deleted', '=', false);

  if (opts.channelIds && opts.channelIds.length > 0) {
    q = q.where('messages.channel_id', 'in', opts.channelIds);
  }
  if (opts.authorId) {
    q = q.where('messages.author_id', '=', opts.authorId);
  }
  if (opts.after) {
    q = q.where('messages.created_at', '>=', opts.after);
  }
  if (opts.before) {
    q = q.where('messages.created_at', '<=', opts.before);
  }

  return q
    .orderBy('rank', 'desc')
    .orderBy('messages.created_at', 'desc')
    .limit(limit)
    .offset(offset)
    .execute() as Promise<SearchResult[]>;
}

export async function getMessageContext(
  db: Kysely<Database>,
  channelId: string,
  messageId: string,
  contextSize: number
): Promise<Message[]> {
  const anchor = await db
    .selectFrom('messages')
    .select(['id', 'created_at'])
    .where('id', '=', messageId)
    .executeTakeFirst();

  if (!anchor) return [];

  const before = await db
    .selectFrom('messages')
    .selectAll()
    .where('channel_id', '=', channelId)
    .where('created_at', '<', anchor.created_at)
    .where('is_deleted', '=', false)
    .orderBy('created_at', 'desc')
    .limit(contextSize)
    .execute();

  const after = await db
    .selectFrom('messages')
    .selectAll()
    .where('channel_id', '=', channelId)
    .where('created_at', '>', anchor.created_at)
    .where('is_deleted', '=', false)
    .orderBy('created_at', 'asc')
    .limit(contextSize)
    .execute();

  const anchorMsg = await db
    .selectFrom('messages')
    .selectAll()
    .where('id', '=', messageId)
    .executeTakeFirst();

  const all = [
    ...before.reverse(),
    ...(anchorMsg ? [anchorMsg] : []),
    ...after,
  ];

  return all;
}

export async function countMessages(
  db: Kysely<Database>,
  channelId?: string
): Promise<number> {
  let q = db
    .selectFrom('messages')
    .select(db.fn.countAll<number>().as('count'))
    .where('is_deleted', '=', false);
  if (channelId) {
    q = q.where('channel_id', '=', channelId);
  }
  const row = await q.executeTakeFirst();
  return Number(row?.count ?? 0);
}

export async function streamMessages(
  db: Kysely<Database>,
  opts: {
    channelIds?: string[];
    authorId?: string;
    after?: Date;
    before?: Date;
    query?: string;
    batchSize?: number;
  },
  onBatch: (messages: Message[]) => Promise<void>
): Promise<void> {
  const batchSize = opts.batchSize ?? 500;
  let lastId: string | null = null;
  let done = false;

  while (!done) {
    let q = db
      .selectFrom('messages')
      .selectAll()
      .where('is_deleted', '=', false)
      .orderBy('id', 'asc')
      .limit(batchSize);

    if (lastId !== null) {
      q = q.where('id', '>', lastId);
    }
    if (opts.channelIds && opts.channelIds.length > 0) {
      q = q.where('channel_id', 'in', opts.channelIds);
    }
    if (opts.authorId) {
      q = q.where('author_id', '=', opts.authorId);
    }
    if (opts.after) {
      q = q.where('created_at', '>=', opts.after);
    }
    if (opts.before) {
      q = q.where('created_at', '<=', opts.before);
    }
    if (opts.query) {
      q = q.where(
        sql<boolean>`search_vector @@ plainto_tsquery('english', ${opts.query})`
      );
    }

    const batch = await q.execute();
    if (batch.length === 0) {
      done = true;
    } else {
      await onBatch(batch);
      lastId = batch[batch.length - 1].id;
      if (batch.length < batchSize) done = true;
    }
  }
}
