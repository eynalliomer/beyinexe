#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { sunucuKur } from "../src/mcp.ts";

// stdout MCP protokolüne ayrılmıştır; tanı mesajları yalnız stderr'e.
const sunucu = sunucuKur();
await sunucu.connect(new StdioServerTransport());
process.stderr.write("beyinexe MCP hazır\n");
