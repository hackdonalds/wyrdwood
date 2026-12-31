// The one server of Wyrdwood: it hands out the game, passes messages between the people at a table, and lets AI agents in over MCP.
//   bun server/index.js     PORT (8000), HOST (0.0.0.0) and DIR (the built game, ../dist) can be set in the environment
// Nothing is written to disk. Boards are saved in the browsers; the server keeps the tables that are in use in memory, so that a game goes on when its game master is away.
import { Tables } from './tables.js';
import { mcp } from './mcp.js';
import { site } from './site.js';

export function start({ port = 8000, hostname = '0.0.0.0', dir = new URL('../dist/', import.meta.url).pathname } = {}) {
  const tables = new Tables(), files = site(dir);
  return Bun.serve({
    port, hostname, maxRequestBodySize: 2e6, idleTimeout: 120, // seconds; a tool may take a while
    fetch(req, server) {
      const { pathname } = new URL(req.url);
      if (pathname === '/ws') return server.upgrade(req, { data: {} }) ? undefined : new Response('A game connects here.', { status: 426 });
      if (pathname === '/mcp') return mcp(req, tables);
      return files(req, pathname);
    },
    websocket: { maxPayloadLength: 12e6, backpressureLimit: 64e6, closeOnBackpressureLimit: true, idleTimeout: 90, perMessageDeflate: false, open: s => tables.came(s), message: (s, d) => tables.heard(s, d), close: s => tables.left(s) },
  });
}
// A mistake at one table must not end the game at the others.
if (import.meta.main) for (const e of ['unhandledRejection', 'uncaughtException']) process.on(e, x => console.error(e, x));
if (import.meta.main) { const s = start({ port: +process.env.PORT || 8000, hostname: process.env.HOST || '0.0.0.0', ...(process.env.DIR ? { dir: process.env.DIR } : {}) }); console.log(`Wyrdwood is on ${s.url}`); }
