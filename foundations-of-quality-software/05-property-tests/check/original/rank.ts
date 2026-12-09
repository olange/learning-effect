export interface Entry {
  readonly text: string
  readonly count: number
}

/** The rows of a word cloud, in the order the slide shows them. Hidden phrases are left out. */
export function rankEntries(submissions: ReadonlyArray<string>, hidden: ReadonlySet<string>): Array<Entry> {
  const counts = new Map<string, number>()
  for (const text of submissions) {
    if (!hidden.has(text)) counts.set(text, (counts.get(text) ?? 0) + 1)
  }
  return [...counts]
    .map(([text, count]) => ({ text, count }))
    .sort((left, right) => right.count - left.count)
}
