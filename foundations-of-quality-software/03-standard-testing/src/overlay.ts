export interface Results {
  readonly counts: Readonly<Record<string, number>>
  readonly total: number
}

/** What a phone shows between the tap and the server's answer: the last results, with this person's vote in them. */
export function overlay(results: Results, _previous: string | undefined, next: string): Results {
  const counts = { ...results.counts }
  counts[next] = (counts[next] ?? 0) + 1
  return { counts, total: results.total + 1 }
}
