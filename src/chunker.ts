/**
 * Character-based chunking with a configurable overlap.
 *
 * The one relationship that makes it work:
 *   step = chunkSize - overlap
 * Each window advances by `step`, so consecutive chunks share exactly `overlap`
 * characters. Overlap preserves context that would otherwise be split across a
 * boundary, so a query matching text near a seam still retrieves coherent context.
 *
 * Guards:
 *  - overlap must be < chunkSize, otherwise step <= 0 and the loop never advances
 *    (an infinite loop). This is the single most important invariant.
 */
export function chunkText(text: string, chunkSize: number, overlap: number): string[] {
  if (chunkSize <= 0) throw new Error("chunkSize must be greater than 0");
  if (overlap < 0) throw new Error("overlap must not be negative");
  if (overlap >= chunkSize) {
    throw new Error("overlap must be smaller than chunkSize (otherwise the window never advances)");
  }

  const trimmed = text.trim();
  if (trimmed.length === 0) return [];
  if (trimmed.length <= chunkSize) return [trimmed];

  const step = chunkSize - overlap;
  const chunks: string[] = [];

  for (let start = 0; start < trimmed.length; start += step) {
    chunks.push(trimmed.slice(start, start + chunkSize));
    // Stop once this window reaches the end, so we don't emit a redundant sliver.
    if (start + chunkSize >= trimmed.length) break;
  }

  return chunks;
}
