import Redis from 'ioredis';

const TEST_REDIS_URL = 'redis://localhost:6380';

let client: Redis | null = null;

function getClient(): Redis {
  if (!client) {
    client = new Redis(TEST_REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableOfflineQueue: false,
    });
  }
  return client;
}

export async function flushTestRedis(): Promise<void> {
  try {
    await getClient().flushdb();
  } catch {
    // Redis may not be available in mocked test runs
  }
}

export async function disconnectTestRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}
