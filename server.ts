import { spawn } from 'bun';
import { mkdir, statfs } from 'node:fs/promises';
import { join } from 'node:path';

const dataDir = process.env.ACDE_APP_DATA;
const socketDir = process.env.ACDE_APP_SOCKETS;
if (!dataDir || !socketDir) {
  throw new Error('Memos needs the Dopame application data and socket directories.');
}

const socket = join(socketDir, 'memos.sock');
const executable = join(import.meta.dir, 'vendor/memos/memos');
const upstream = 'http://acde.local';
const forwardedHeaders = ['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade'];
const tmpfs = 0x01021994;

function proxyHeaders(input: Headers) {
  const headers = new Headers(input);
  for (const name of (headers.get('connection') ?? '').split(',')) {
    if (name.trim()) headers.delete(name.trim());
  }
  for (const name of forwardedHeaders) headers.delete(name);
  return headers;
}

async function storageDirectory(dataDirectory: string) {
  await mkdir(dataDirectory, { recursive: true });
  if ((await statfs(dataDirectory)).type !== tmpfs) return dataDirectory;

  // Older Dopame guests mount only the app's storage directory across launches.
  const appStorage = join(dataDirectory, '..', '..', 'storage', 'app-memos');
  const storage = await statfs(appStorage).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!storage || storage.type === tmpfs) return dataDirectory;

  const memosDirectory = join(appStorage, 'memos-backend');
  await mkdir(memosDirectory, { recursive: true });
  return memosDirectory;
}

async function startMemos(dataDirectory: string) {
  const storage = await storageDirectory(dataDirectory);
  const memos = spawn({
    cmd: [executable, '--unix-sock', socket, '--data', storage, '--instance-url', upstream, '--config-apply', 'off'],
    stdout: 'inherit',
    stderr: 'inherit',
  });

  let stopping = false;
  function stop() {
    stopping = true;
    memos.kill();
  }
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  void memos.exited.then((status) => {
    if (!stopping) console.error(`Memos stopped unexpectedly with status ${status}.`);
    process.exit(stopping ? 0 : 1);
  });

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(upstream, {
        unix: socket,
        method: 'HEAD',
        signal: AbortSignal.timeout(500),
      });
      if (response.ok) return;
    } catch {
      // The socket is unavailable until Memos finishes opening its database.
    }
    await Bun.sleep(100);
  }
  console.error('Memos did not become ready within 15 seconds.');
  memos.kill();
}

const ready = startMemos(dataDir);
void ready.catch((error) => {
  console.error('Memos could not start.', error);
  process.exit(1);
});

export default {
  // Memos sends SSE heartbeats every 30 seconds, beyond Bun's default idle timeout.
  idleTimeout: 0,
  async fetch(request: Request): Promise<Response> {
    await ready;
    const { pathname, search } = new URL(request.url);
    const headers = proxyHeaders(request.headers);
    headers.delete('host');
    headers.set('accept-encoding', 'identity');

    try {
      const response = await fetch(`${upstream}${pathname}${search}`, {
        unix: socket,
        method: request.method,
        headers,
        body: request.body,
        redirect: 'manual',
        signal: request.signal,
        decompress: false,
      });
      return new Response(response.body, {
        status: response.status,
        headers: proxyHeaders(response.headers),
      });
    } catch (error) {
      if (!request.signal.aborted) console.error('Memos request failed.', error);
      return new Response('Memos is temporarily unavailable.', { status: 503 });
    }
  },
};
