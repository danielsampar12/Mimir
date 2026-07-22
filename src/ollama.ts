import type { Config } from "./config.js";

/**
 * Thin adapter over the local Ollama HTTP API. Uses Node's built-in fetch —
 * no HTTP client dependency. Embeddings and generation both run locally, so
 * nothing (and no tokens) ever leaves the machine.
 */

interface EmbeddingsResponse {
  embedding: number[];
}

interface GenerateResponse {
  response: string;
}

export async function embed(text: string, cfg: Config): Promise<number[]> {
  const res = await fetch(`${cfg.ollamaBaseUrl}/api/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: cfg.embedModel, prompt: text }),
  });

  if (!res.ok) {
    throw new Error(`Ollama embeddings failed (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as EmbeddingsResponse;
  return data.embedding;
}

export async function generate(prompt: string, cfg: Config): Promise<string> {
  const res = await fetch(`${cfg.ollamaBaseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: cfg.chatModel,
      prompt,
      // stream:false so we get one complete JSON response instead of NDJSON chunks.
      stream: false,
      // Cap the context window so the KV cache stays small. Ollama otherwise
      // allocates a large default context (a big KV cache) that can thrash or
      // OOM on limited RAM. Our prompt (top-k chunks + instructions) is small,
      // so a modest window is plenty.
      options: { num_ctx: cfg.numCtx },
    }),
  });

  if (!res.ok) {
    throw new Error(`Ollama generate failed (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as GenerateResponse;
  return data.response;
}
