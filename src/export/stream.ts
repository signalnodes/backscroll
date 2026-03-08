import fs from 'fs';
import type { Kysely } from 'kysely';
import type { Database } from '../storage/db.js';
import { streamMessages } from '../storage/queries/messages.js';
import { toJsonLines } from './formatter.js';
import type { ExportFormat } from './formatter.js';

export interface ExportOptions {
  channelIds?: string[];
  authorId?: string;
  after?: Date;
  before?: Date;
  query?: string;
  format?: ExportFormat;
  outputPath?: string;
}

export async function exportMessages(
  db: Kysely<Database>,
  opts: ExportOptions
): Promise<number> {
  const format = opts.format ?? 'ndjson';
  const out = opts.outputPath
    ? fs.createWriteStream(opts.outputPath, { encoding: 'utf8' })
    : process.stdout;

  let count = 0;
  const allMessages: object[] = [];

  if (format === 'json') {
    // Collect all, then emit JSON array
    await streamMessages(
      db,
      {
        channelIds: opts.channelIds,
        authorId: opts.authorId,
        after: opts.after,
        before: opts.before,
        query: opts.query,
      },
      async (batch) => {
        allMessages.push(...batch);
        count += batch.length;
      }
    );
    const json = JSON.stringify(allMessages, null, 2);
    await writeToStream(out, json + '\n');
  } else {
    // NDJSON: stream each message as a line
    await streamMessages(
      db,
      {
        channelIds: opts.channelIds,
        authorId: opts.authorId,
        after: opts.after,
        before: opts.before,
        query: opts.query,
      },
      async (batch) => {
        const lines = batch.map(toJsonLines).join('\n') + '\n';
        await writeToStream(out, lines);
        count += batch.length;
      }
    );
  }

  if (opts.outputPath) {
    (out as fs.WriteStream).end();
  }

  return count;
}

function writeToStream(
  stream: NodeJS.WritableStream,
  data: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!stream.write(data)) {
      stream.once('drain', resolve);
      stream.once('error', reject);
    } else {
      resolve();
    }
  });
}
