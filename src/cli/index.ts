#!/usr/bin/env node
import { nodeIO } from "./node-io.js";
import { runCli } from "./run.js";

process.exitCode = await runCli(process.argv.slice(2), nodeIO());
