// The room's own results, on a debrief. The instructor types what the room's tables reported
// (how many tables' agents found the mistakes, how long their reviews took, what they cost), and the
// table shows it beside the exercise's check. Nothing is measured or sent anywhere: the room's
// numbers stay in this browser only (localStorage, always in try/catch), so a refresh keeps them.
import { useEffect, useState } from "preact/hooks"

export interface TallyRow {
  /** Stable key for this row, unique within the tally. */
  readonly id: string
  /** What the room reports, in the attendee's words: "Tables whose agent found every mistake by reading". */
  readonly label: string
  /** What the exercise's check gives for the same row, in words: "every mistake, every run". */
  readonly check: string
  /** A hint inside the empty box: "for example, 3 of 8". */
  readonly placeholder?: string
  /** The measured value for this row from the experiment named by `reference`, if any. */
  readonly measured?: string
}

export interface RoomTallyProps {
  /** Storage key, unique on the site, such as "00-types". */
  id: string
  /** The heading over the table. */
  title: string
  /** The check column's heading, such as "pnpm check". Shown as code. */
  checkName: string
  rows: ReadonlyArray<TallyRow>
  /** One or two sentences under the table: what to compare. */
  note?: string
  /** A column of measured values to compare the room with, such as the opening's Opus row. */
  reference?: { readonly heading: string; readonly href?: string }
}

const storageKey = (id: string) => `room-tally:${id}`

function load(id: string): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(storageKey(id))
    const parsed: unknown = raw === null ? {} : JSON.parse(raw)
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function save(id: string, values: Record<string, string>): void {
  try {
    window.localStorage.setItem(storageKey(id), JSON.stringify(values))
  } catch {
    // Storage may be blocked; the tally still works for this visit.
  }
}

export default function RoomTally({ id, title, checkName, rows, note, reference }: RoomTallyProps) {
  const [values, setValues] = useState<Record<string, string>>({})
  useEffect(() => setValues(load(id)), [id])
  const set = (row: string, value: string) => {
    const next = { ...values, [row]: value }
    setValues(next)
    save(id, next)
  }
  const clear = () => {
    setValues({})
    save(id, {})
  }
  return (
    <figure class="tally card">
      <figcaption class="tally-head">
        <span class="prov prov-illustrative">The room</span>
        <span class="tally-title">{title}</span>
      </figcaption>
      <p class="tally-lead">Each table of attendees reports what its agent claimed and what its own check run found; the instructor types the room's answer in each row: how many tables, or, where the row asks for a time, a count or an example, the value the room reports.</p>
      <div class="tally-wrap">
        <table class="tally-table">
          <thead>
            <tr>
              <th scope="col">What to compare</th>
              <th scope="col" class="tally-room"><i class="key key-reader" />The room's tables</th>
              <th scope="col" class="tally-check"><i class="key key-check" /><code>{checkName}</code></th>
              {reference && <th scope="col" class="tally-ref">{reference.href ? <a href={reference.href}>{reference.heading}</a> : reference.heading}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.label}</th>
                <td data-label="The room's tables">
                  <input
                    class="tally-input"
                    type="text"
                    inputMode="text"
                    aria-label={`${r.label}: the room's tables`}
                    placeholder={r.placeholder ?? "type the room's answer"}
                    value={values[r.id] ?? ""}
                    onInput={(e) => set(r.id, e.currentTarget.value)}
                  />
                </td>
                <td data-label={checkName}>{r.check}</td>
                {reference && <td data-label={reference.heading} class="tally-ref">{r.measured ?? "–"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer class="tally-foot">
        {note && <p>{note}</p>}
        <p>
          The instructor types the room's answers; they are kept in this browser only, and never sent anywhere.{" "}
          <button type="button" class="btn btn-quiet btn-sm" onClick={clear}>Clear</button>
        </p>
      </footer>
    </figure>
  )
}
