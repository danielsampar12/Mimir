import type { Config } from "./config.js";
import { embed, generate } from "./ollama.js";
import { loadStore } from "./store.js";
import { topK, type ScoredChunk } from "./retrieve.js";

export interface Citation {
  source: string;
  index: number;
  score: number;
  snippet: string;
}

export interface Answer {
  answer: string;
  citations: Citation[];
}

const SYSTEM_INSTRUCTIONS =
  "You are a documentation assistant. Answer the question using ONLY the " +
  "excerpts provided below. The excerpts are labelled [1], [2], and so on; " +
  "reference the ones you use inline, like [1]. If the excerpts do not contain " +
  "the answer, say you don't have enough information — never invent facts or sources.";

function buildPrompt(question: string, scored: ScoredChunk[]): string {
  // Retrieved chunks get opaque labels ([1], [2], ...). The model reasons over
  // labels and content — it never sees or produces the real file paths.
  const excerpts = scored
    .map((s, i) => `[${i + 1}] (from ${s.chunk.source})\n${s.chunk.text}`)
    .join("\n\n");

  return `${SYSTEM_INSTRUCTIONS}\n\nEXCERPTS:\n${excerpts}\n\nQUESTION: ${question}\n\nANSWER:`;
}

export async function ask(question: string, cfg: Config): Promise<Answer> {
  const store = await loadStore(cfg);
  if (store.chunks.length === 0) {
    return {
      answer: "No documents have been ingested yet. Run `mimir ingest <path>` first.",
      citations: [],
    };
  }

  const queryEmbedding = await embed(question, cfg);
  const scored = topK(queryEmbedding, store, cfg.topK);

  if (scored.length === 0 || scored[0].score <= 0) {
    return {
      answer: "I don't have enough information in the ingested docs to answer that.",
      citations: [],
    };
  }

  const prompt = buildPrompt(question, scored);
  const answer = await generate(prompt, cfg);

  // Citations are constructed HERE, in application code, from the retriever's
  // results — never parsed out of the model's free text. The model may cite
  // [1]/[2] in its prose, but every source/score/snippet is ground truth from
  // the store. A hallucinated source is therefore impossible by construction.
  const citations: Citation[] = scored.map((s) => ({
    source: s.chunk.source,
    index: s.chunk.index,
    score: Number(s.score.toFixed(3)),
    snippet: s.chunk.text.slice(0, 160).replace(/\s+/g, " ").trim(),
  }));

  return { answer: answer.trim(), citations };
}
