import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DISCORD_BOT_TOKEN: z.string().min(1, 'DISCORD_BOT_TOKEN is required'),
});

function loadConfig() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const missing = result.error.errors.map((e) => e.message).join('\n  ');
    console.error(`Configuration error:\n  ${missing}`);
    console.error('\nCopy .env.example to .env and fill in the required values.');
    process.exit(1);
  }
  return result.data;
}

export type Config = z.infer<typeof schema>;

let _config: Config | null = null;

export function getConfig(): Config {
  if (!_config) {
    _config = loadConfig();
  }
  return _config;
}

export function getConfigOrNull(): Config | null {
  const result = schema.safeParse(process.env);
  return result.success ? result.data : null;
}
