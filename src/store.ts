import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { Config } from "./config.js";

/**
 * The vector store is deliberately a plain JSON file: an array of chunks, each
 * carrying its source, its text, and its embedding. For a personal docs store
 * (hundreds to low thousands of chunks) this is instant to load and search.
 * At real scale I'd move to sqlite-vec or pgvector — but adding a vector index
 * for a few thousand rows would be complexity with no payoff.
 */

export interface Chunk {
  id: string; // "<source>#<index>"
  source: string; // file path the chunk came from
  index: number; // chunk position within that source
  text: string;
  embedding: number[];
}

export interface Store {
  chunks: Chunk[];
}

export async function loadStore(cfg: Config): Promise<Store> {
  try {
    const raw = await readFile(cfg.storePath, "utf8");
    return JSON.parse(raw) as Store;
  } catch (err) {
    if (isNotFound(err)) return { chunks: [] };
    throw err;
  }
}

export async function saveStore(store: Store, cfg: Config): Promise<void> {
  await mkdir(dirname(cfg.storePath), { recursive: true });
  await writeFile(cfg.storePath, JSON.stringify(store, null, 2), "utf8");
}

function isNotFound(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "ENOENT";
}
