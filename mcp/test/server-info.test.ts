// S20 tail (SLICE_20_FOUNDING.md \u00a79.28 item 2.6): `initialize` reports the package's version.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('initialize reports serverInfo.version as the package.json version', async () => {
  // dist/mcp/test -> mcp/
  const manifest = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { name: string; version: string };
  const client = new Client({ name: 'server-info-test', version: '0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../src/index.js', import.meta.url))],
  }));
  try {
    assert.deepEqual(client.getServerVersion(), { name: manifest.name, version: manifest.version });
  } finally {
    await client.close();
  }
});
