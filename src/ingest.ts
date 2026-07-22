import { readFile, readdir, stat } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import type { Config } from "./config.js";
import { chunkText } from "./chunker.js";
import { embed } from "./ollama.js";
import { loadStore, saveStore, type Chunk } from "./store.js";

const TEXT_EXTENSIONS = new Set([
  ".md", ".mdx", ".txt", ".rst",
  ".ts", ".tsx", ".js", ".jsx",
  ".py", ".go", ".rs", ".java",
  ".json", ".yaml", ".yml",
]);

const IGNORED_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", "vendor", ".venv", "__pycache__",
]);

async function collectFiles(path: string): Promise<string[]> {
  const info = await stat(path);
  if (info.isFile()) return [path];

  const files: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        await walk(join(dir, entry.name));
      } else if (TEXT_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
        files.push(join(dir, entry.name));
      }
    }
  }
  await walk(path);
  return files;
}

export interface IngestResult {
  files: number;
  chunks: number;
}

export async function ingest(
  path: string,
  cfg: Config,
  log: (message: string) => void = () => {},
): Promise<IngestResult> {
  const files = await collectFiles(path);
  const store = await loadStore(cfg);

  // Re-ingest is idempotent per source: drop any existing chunks for the files
  // we're about to read, then re-add. Running ingest twice never duplicates.
  const incoming = new Set(files);
  store.chunks = store.chunks.filter((c) => !incoming.has(c.source));

  let chunkCount = 0;
  for (const file of files) {
    const text = await readFile(file, "utf8");
    const pieces = chunkText(text, cfg.chunkSize, cfg.chunkOverlap);
    log(`  ${relative(process.cwd(), file)} → ${pieces.length} chunks`);

    for (let i = 0; i < pieces.length; i++) {
      const embedding = await embed(pieces[i], cfg);
      const chunk: Chunk = {
        id: `${file}#${i}`,
        source: file,
        index: i,
        text: pieces[i],
        embedding,
      };
      store.chunks.push(chunk);
      chunkCount++;
    }
  }

  await saveStore(store, cfg);
  return { files: files.length, chunks: chunkCount };
}
