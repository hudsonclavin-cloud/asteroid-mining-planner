// MCP 0.2.1 (S21-R9): the zod 4 upgrade leaves the advertised output contract as 0.2.0 published it.

import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('every tool advertises the 0.2.0 output schema: six required fields, value optional and unconstrained', async () => {
  const client = new Client({ name: 'output-schema-test', version: '0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../src/index.js', import.meta.url))],
  }));
  try {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 7);
    for (const tool of tools) {
      const schema = tool.outputSchema;
      assert.ok(schema, tool.name);
      assert.deepEqual(
        [...(schema.required ?? [])].sort(),
        ['assumptions', 'confidence', 'envelope_version', 'provenance', 'tool', 'validity_envelope'],
        tool.name
      );
      assert.deepEqual(
        Object.keys(schema.properties ?? {}).sort(),
        ['as_of', 'assumptions', 'confidence', 'coverage', 'envelope_version', 'provenance', 'refusal', 'tool', 'validity_envelope', 'value'],
        tool.name
      );
      assert.deepEqual(schema.properties?.value, { anyOf: [{}, { type: 'null' }] }, tool.name);
    }
  } finally {
    await client.close();
  }
});
