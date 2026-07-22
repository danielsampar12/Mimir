import type { Store, Chunk } from "./store.js";

/**
 * Cosine similarity between two vectors. Returns a value in [-1, 1]; for text
 * embeddings it's effectively [0, 1], where 1 means "same direction / same
 * meaning". Note we compute *similarity* directly (higher = better) rather than
 * a distance — so there's no distance-vs-similarity inversion to get wrong.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface ScoredChunk {
  chunk: Chunk;
  score: number;
}

/**
 * Top-k retrieval via a linear scan. O(n) over the store, sorted by similarity.
 * Fine at this scale (see store.ts for the "no index yet" rationale).
 */
export function topK(queryEmbedding: number[], store: Store, k: number): ScoredChunk[] {
  return store.chunks
    .map((chunk) => ({ chunk, score: cosineSimilarity(queryEmbedding, chunk.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
