import type { Message } from '../storage/schema.js';

export function toJsonLines(message: Message): string {
  return JSON.stringify(message);
}

export function toJsonArray(messages: Message[]): string {
  return JSON.stringify(messages, null, 2);
}

export type ExportFormat = 'json' | 'ndjson';
