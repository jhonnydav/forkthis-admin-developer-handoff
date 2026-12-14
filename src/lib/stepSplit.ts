/**
 * Turn a pasted block of instructions into separate steps. Numbered lists,
 * bullets and sentences are all split; nothing is invented or reworded, and
 * the caller shows the result before replacing anything.
 */
export function splitSteps(text: string): string[] {
  const cleaned = text.replace(/\r/g, '').trim()
  if (!cleaned) return []
  const byLine = cleaned.split('\n').map(line => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim()).filter(Boolean)
  const pieces = byLine.length > 1
    ? byLine
    : cleaned.replace(/\s*\b\d+[.)]\s+/g, '\n').split('\n').flatMap(chunk => chunk.split(/(?<=[.!?])\s+(?=[A-Z])/)).map(piece => piece.trim()).filter(Boolean)
  return pieces.map(piece => piece.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean)
}

/** Worth offering a split: one long line, or one paragraph of several sentences. */
export function looksLikeOneBlock(lines: readonly string[]): boolean {
  const filled = lines.map(line => line.trim()).filter(Boolean)
  if (filled.length !== 1) return false
  const only = filled[0]
  return only.length > 120 && splitSteps(only).length > 1
}
