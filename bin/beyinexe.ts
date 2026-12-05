#!/usr/bin/env node
import { calistir } from "../src/cli.ts";

const s = calistir(process.argv.slice(2));
if (s.cikti) (s.kod === 0 ? process.stdout : process.stderr).write(s.cikti.endsWith("\n") ? s.cikti : s.cikti + "\n");
process.exit(s.kod);
