import { submit } from "./entry.ts"

/** Every participant's entries on one poll, from what they sent, in order. */
export function collect(sent: ReadonlyArray<{ readonly who: string; readonly text: string }>): Map<string, ReadonlyArray<string>> {
  const byPerson = new Map<string, ReadonlyArray<string>>()
  for (const { who, text } of sent) byPerson.set(who, submit(byPerson.get(who) ?? [], text).entries)
  return byPerson
}

/** The cloud: each entry and how many people have it, most popular first, then alphabetically. */
export function cloud(byPerson: ReadonlyMap<string, ReadonlyArray<string>>): Array<{ readonly text: string; readonly count: number }> {
  const counts = new Map<string, number>()
  for (const entries of byPerson.values()) for (const entry of entries) counts.set(entry, (counts.get(entry) ?? 0) + 1)
  return [...counts].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count || (a.text < b.text ? -1 : 1))
}
