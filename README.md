# Mimir

*In Norse myth, Mimir guards the well of wisdom — Odin gave an eye to drink from it.*
*Mimir is a local-first RAG CLI: point it at your docs, then ask questions and get*
*grounded answers with citations. No cloud, no API keys, no tokens.*

## What it does

```
mimir ingest ./docs        # read → chunk → embed → store (locally)
mimir ask "how do I ...?"  # retrieve the most relevant chunks → grounded answer + sources
```

Everything runs against a local [Ollama](https://ollama.com) instance, so your
documents never leave your machine.

## How it works (the RAG pipeline)

```
ingest:  files → chunkText() → embed each chunk (nomic-embed-text) → JSON store
ask:     question → embed → cosine top-k over the store → grounded prompt
         → local model (qwen2.5-coder) → answer + app-built citations
```

Each stage is one small module:

| File | Responsibility |
|---|---|
| `src/chunker.ts` | Character chunking with overlap. `step = chunkSize - overlap`; guards `overlap < chunkSize`. |
| `src/ollama.ts` | Adapter over the local Ollama API (`/api/embeddings`, `/api/generate`) using built-in `fetch`. |
| `src/store.ts` | The vector store — a plain JSON array of `{source, text, embedding}`. |
| `src/retrieve.ts` | `cosineSimilarity` + `topK` (linear scan). |
| `src/ingest.ts` | Walk a path, chunk + embed each file, idempotently upsert into the store. |
| `src/ask.ts` | Embed the question, retrieve, build the grounded prompt, generate, attach citations. |
| `src/cli.ts` | `ingest` / `ask` commands (Commander). |

## Design decisions

- **Citations are built in application code, not parsed from the model.** The model
  reasons over opaque labels (`[1]`, `[2]`) and may cite them in prose, but every
  returned `source`/`score`/`snippet` comes straight from the retriever. A
  hallucinated source is impossible by construction.
- **Similarity, not distance.** `retrieve.ts` computes cosine *similarity*
  directly (1.0 = identical), so there's no distance→similarity conversion to get
  wrong.
- **A JSON store, on purpose.** For a personal docs store (hundreds–low thousands
  of chunks) a linear cosine scan is sub-millisecond. `sqlite-vec` / `pgvector`
  would be the move at real scale — not before.
- **Idempotent ingest.** Re-ingesting a path replaces that path's chunks instead
  of duplicating them.

## Requirements

- Node 18+ (uses built-in `fetch`)
- [Ollama](https://ollama.com) running locally, with:
  - an embedding model: `ollama pull nomic-embed-text`
  - a chat model: e.g. `ollama pull qwen2.5-coder:3b` (small/fast; bump to a
    larger model if you have the RAM)

## Usage

```bash
npm install

# index some docs
npm run mimir -- ingest ./docs

# ask a question
npm run mimir -- ask "what is the retention policy?"

# tune retrieval / chunking
npm run mimir -- ingest ./docs --chunk-size 800 --overlap 100
npm run mimir -- ask "..." --top-k 8
```

## Configuration

Defaults live in `src/config.ts`; override via env vars:

| Env var | Default | Meaning |
|---|---|---|
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama endpoint |
| `MIMIR_EMBED_MODEL` | `nomic-embed-text` | embedding model |
| `MIMIR_CHAT_MODEL` | `qwen2.5-coder:3b` | generation model |
| `MIMIR_NUM_CTX` | `8192` | context window (tokens) requested from Ollama |
| `MIMIR_CHUNK_SIZE` | `1000` | characters per chunk |
| `MIMIR_CHUNK_OVERLAP` | `150` | overlap between chunks |
| `MIMIR_TOP_K` | `5` | chunks retrieved per question |
| `MIMIR_STORE` | `~/.mimir/store.json` | vector store path |

## License

MIT
