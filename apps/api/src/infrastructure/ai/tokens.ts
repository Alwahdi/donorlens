import tiktoken, { type Tiktoken } from 'tiktoken';

let encoder: Tiktoken | null = null;

async function getEncoder(): Promise<Tiktoken> {
  if (!encoder) {
    encoder = tiktoken.get_encoding('cl100k_base');
  }
  return encoder;
}

export async function countTokens(text: string): Promise<number> {
  const enc = await getEncoder();
  return enc.encode(text).length;
}

export async function countMessagesTokens(
  messages: Array<{ role: string; content: unknown }>
): Promise<number> {
  const enc = await getEncoder();
  let total = 0;

  for (const msg of messages) {
    total += 4;
    total += msg.role.length + 1;

    if (typeof msg.content === 'string') {
      total += enc.encode(msg.content).length;
    } else if (Array.isArray(msg.content)) {
      for (const part of msg.content) {
        if (typeof part === 'object' && part !== null && 'text' in part) {
          total += enc.encode(String((part as { text: unknown }).text)).length;
        }
      }
    }
  }

  total += 3;
  return total;
}

export function countTokensSync(text: string): number {
  return Math.ceil(text.length / 4);
}
