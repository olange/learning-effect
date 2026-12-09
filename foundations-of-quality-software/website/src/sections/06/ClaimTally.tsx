// The debrief's count: for the reviewer's list and the attacker's tests, how many claims were real,
// how many were false alarms, and how many real bugs each missed. The instructor types the room's
// numbers in; they are kept in this browser only.
import { useEffect, useState } from "preact/hooks"

const ROWS = [
  { id: "reviewer", label: "Reviewer: a list of bugs" },
  { id: "attacker", label: "Attacker: failing tests" },
] as const
const COLS = [
  { id: "real", label: "Real" },
  { id: "false", label: "False alarms" },
  { id: "missed", label: "Missed" },
] as const

type Counts = Record<string, string>
const KEY = "tally-05-claims"

export default function ClaimTally() {
  const [counts, setCounts] = useState<Counts>({})
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) setCounts(JSON.parse(raw) as Counts)
    } catch {
      // Storage can be blocked. Start empty.
    }
  }, [])
  const set = (key: string, value: string) => {
    const next = { ...counts, [key]: value }
    setCounts(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Not saved. The numbers still show.
    }
  }
  return (
    <table class="ct">
      <caption class="visually-hidden">Claims counted for each way of asking</caption>
      <thead>
        <tr>
          <th scope="col">The room's count</th>
          {COLS.map((c) => <th key={c.id} scope="col">{c.label}</th>)}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((r) => (
          <tr key={r.id}>
            <th scope="row">{r.label}</th>
            {COLS.map((c) => {
              const key = `${r.id}-${c.id}`
              return (
                <td key={c.id}>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`${r.label}, ${c.label}`}
                    value={counts[key] ?? ""}
                    onInput={(e) => set(key, (e.currentTarget as HTMLInputElement).value)}
                  />
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
