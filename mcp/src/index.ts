#!/usr/bin/env node
import { readFileSync } from 'node:fs';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import { registerReferenceResources } from './resources/reference.js';
import { registerCatalogTools } from './tools/catalog.js';
import { registerDlaFeasibilityTool } from './tools/dla-feasibility.js';
import { registerEstimateMissionCostTool } from './tools/estimate-mission-cost.js';
import { registerExplainCellTool } from './tools/explain-cell.js';
import { registerGetValidationReportTool } from './tools/get-validation-report.js';
import { registerPorkchopScanTool } from './tools/porkchop-scan.js';

// \u00a79.28 item 2.6: the version `initialize` reports is the package's own. From dist/mcp/src/ the
// manifest is three levels up, both in a checkout and in the installed package.
const { version } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string };

const server = new McpServer({
  name: 'aster-mission-mcp',
  version
});

registerCatalogTools(server);
registerPorkchopScanTool(server);
registerExplainCellTool(server);
registerDlaFeasibilityTool(server);
registerEstimateMissionCostTool(server);
registerGetValidationReportTool(server);
registerReferenceResources(server);

const transport = new StdioServerTransport();
await server.connect(transport);
