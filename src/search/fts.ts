import type { Kysely } from 'kysely';
import type { Database } from '../storage/db.js';
import {
  searchMessages,
  getMessageContext,
} from '../storage/queries/messages.js';
import type { SearchOptions, SearchResult } from '../storage/queries/messages.js';
import type { Message } from '../storage/schema.js';

export { SearchOptions, SearchResult };

export async function search(
  db: Kysely<Database>,
  opts: SearchOptions
): Promise<SearchResult[]> {
  return searchMessages(db, opts);
}

export async function searchWithContext(
  db: Kysely<Database>,
  opts: SearchOptions,
  contextSize: number
): Promise<{ match: SearchResult; context: Message[] }[]> {
  const results = await searchMessages(db, opts);

  const withContext = await Promise.all(
    results.map(async (match) => {
      const context = await getMessageContext(
        db,
        match.channel_id,
        match.id,
        contextSize
      );
      return { match, context };
    })
  );

  return withContext;
}
