import { homedir } from "node:os";
import { join } from "node:path";

/**
 * All of Mimir's tunables in one place. Defaults are sensible for a personal
 * documentation store; every value can be overridden by an env var (deploy-time
 * config) or a CLI flag (per-invocation).
 */
export interface Config {
  ollamaBaseUrl: string;
  embedModel: string; // local embedding model (text -> vector)
  chatModel: string; // local model that writes the grounded answer
  numCtx: number; // context window (in tokens) requested from Ollama
  chunkSize: number; // characters per chunk
  chunkOverlap: number; // characters shared between adjacent chunks
  topK: number; // how many chunks to retrieve per question
  storePath: string; // where the JSON vector store lives
}

export function loadConfig(overrides: Partial<Config> = {}): Config {
  return {
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
    embedModel: process.env.MIMIR_EMBED_MODEL ?? "nomic-embed-text",
    chatModel: process.env.MIMIR_CHAT_MODEL ?? "qwen2.5-coder:3b",
    numCtx: numberFromEnv("MIMIR_NUM_CTX", 8192),
    chunkSize: numberFromEnv("MIMIR_CHUNK_SIZE", 1000),
    chunkOverlap: numberFromEnv("MIMIR_CHUNK_OVERLAP", 150),
    topK: numberFromEnv("MIMIR_TOP_K", 5),
    storePath: process.env.MIMIR_STORE ?? join(homedir(), ".mimir", "store.json"),
    ...overrides,
  };
}

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}
