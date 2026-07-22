#!/usr/bin/env node
import { Command } from "commander";
import { loadConfig } from "./config.js";
import { ingest } from "./ingest.js";
import { ask } from "./ask.js";

const program = new Command();

program
  .name("mimir")
  .description("A local-first RAG CLI — query your docs through a local LLM. No cloud, no tokens.")
  .version("0.1.0");

program
  .command("ingest")
  .argument("<path>", "file or directory to index")
  .description("Read, chunk, and embed docs into the local store")
  .option("--chunk-size <n>", "characters per chunk", (v) => parseInt(v, 10))
  .option("--overlap <n>", "overlapping characters between chunks", (v) => parseInt(v, 10))
  .action(async (path: string, opts: { chunkSize?: number; overlap?: number }) => {
    const cfg = loadConfig({
      ...(opts.chunkSize !== undefined ? { chunkSize: opts.chunkSize } : {}),
      ...(opts.overlap !== undefined ? { chunkOverlap: opts.overlap } : {}),
    });
    console.log(`\nIngesting ${path}  (chunk ${cfg.chunkSize}/${cfg.chunkOverlap}, embed ${cfg.embedModel})\n`);
    const result = await ingest(path, cfg, (m) => console.log(m));
    console.log(`\n✓ ${result.chunks} chunks from ${result.files} file(s) → ${cfg.storePath}\n`);
  });

program
  .command("ask")
  .argument("<question>", "question to answer from your ingested docs")
  .description("Ask a question grounded in your ingested docs")
  .option("-k, --top-k <n>", "number of chunks to retrieve", (v) => parseInt(v, 10))
  .action(async (question: string, opts: { topK?: number }) => {
    const cfg = loadConfig({ ...(opts.topK !== undefined ? { topK: opts.topK } : {}) });
    const { answer, citations } = await ask(question, cfg);
    console.log(`\n${answer}\n`);
    if (citations.length > 0) {
      console.log("Sources:");
      citations.forEach((c, i) => {
        console.log(`  [${i + 1}] ${c.source}#${c.index}  (score ${c.score})`);
      });
      console.log("");
    }
  });

program.parseAsync().catch((err: Error) => {
  console.error(`\nError: ${err.message}\n`);
  process.exit(1);
});
