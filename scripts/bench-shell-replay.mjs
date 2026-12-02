// Run with --expose-gc --import tsx and TSX_TSCONFIG_PATH=server/tsconfig.json.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

// Importing the provider barrel normally initializes auth. This fixture needs no DB.
process.env.JWT_SECRET = 'synthetic-benchmark';
process.env.DATABASE_PATH = ':memory:';
const { handleShellConnection, SHELL_PROTOCOL_VERSION } = await import('../server/modules/websocket/services/shell-websocket.service.ts');
const clients = 200;
const messages = 10_000;
const chunkBytes = 16_384;
let live = 0;
let replayed = 0;
class Sink extends EventEmitter {
  readyState = 1;
  send(frame) {
    if (frame.includes('"seq":')) live++;
  }
}
const outputs = [];
const deps = {
  spawn: () => ({ onData: (fn) => outputs.push(fn), onExit() {} }),
  resolveProviderSessionId: () => null,
  stripAnsiSequences: (text) => text,
  extractUrlsFromText: () => [],
  shouldAutoOpenUrlFromOutput: () => false,
};
function connect(id) {
  const ws = new Sink();
  handleShellConnection(ws, deps);
  ws.emit('message', Buffer.from(JSON.stringify({ type: 'init', mode: 'plain-shell', initialCommand: 'echo synthetic', shellProtocolVersion: SHELL_PROTOCOL_VERSION, sessionId: `bench-${id}` })));
  return ws;
}
assert.equal(typeof global.gc, 'function', 'run with --expose-gc');
for (let id = 0; id < clients; id++) connect(id);
assert.equal(outputs.length, clients);
global.gc();
const start = process.memoryUsage().heapUsed;
// Eight busy terminals receive 90% of chunks; the other 192 remain active.
for (let i = 0; i < messages; i++) {
  const id = i % 10 === 0 ? 8 + (i / 10) % 192 : i % 8;
  const chunk = `${i}:`.padEnd(chunkBytes, 'x');
  outputs[id](chunk);
}
assert.equal(live, messages);
global.gc();
const retainedHeapBytes = process.memoryUsage().heapUsed - start;
const peakRssKiB = process.resourceUsage().maxRSS;
for (let id = 0; id < clients; id++) {
  const before = live;
  connect(id);
  replayed += live - before;
}
assert.equal(outputs.length, clients);
console.log(JSON.stringify({ clients, messages, chunkBytes, replayBytes: replayed * chunkBytes, retainedHeapBytes, peakRssKiB }));
