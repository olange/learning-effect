// "Choose three attributes": the room decides what the checkout span records before seeing any
// trace with attributes. The choice is saved in this browser and "Ask the traces" compares only it.
import { useEffect, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { candidates, PICKS, readPicks, savePicks } from "./picks.ts"

export default function PickAttributes() {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([])
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    const p = readPicks()
    if (p) {
      setPicked(p)
      setSaved(true)
    }
  }, [])
  const toggle = (key: string) => {
    setSaved(false)
    setPicked((now) => (now.includes(key) ? now.filter((k) => k !== key) : now.length < PICKS ? [...now, key] : now))
  }
  const full = picked.length === PICKS
  return (
    <div class="pick-attrs">
      <ul class="pa-list" role="group" aria-label="Attributes to record">
        {candidates.map((c) => {
          const on = picked.includes(c.key)
          return (
            <li key={c.key}>
              <button type="button" class={`pa-item ${on ? "is-on" : ""}`} aria-pressed={on} disabled={!on && full} onClick={() => toggle(c.key)}>
                <code>{c.key}</code>
                <span class="pa-why">{c.why}</span>
                <span class={`pa-cost pa-${c.costKind}`}>{c.cost}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div class="code-controls">
        <button type="button" class="btn btn-primary" disabled={!full || saved} onClick={() => { savePicks(picked); setSaved(true) }}>
          <Icon name="check" /> Record these {PICKS}
        </button>
        <button type="button" class="btn btn-quiet" disabled={picked.length === 0} onClick={() => { setPicked([]); setSaved(false); savePicks(null) }}>
          <Icon name="restart" /> Clear
        </button>
        <span class="pa-status" aria-live="polite">
          {saved ? `Saved: ${picked.join(", ")}. “Ask the traces” below compares only these.` : `${picked.length} of ${PICKS} chosen.`}
        </span>
      </div>
    </div>
  )
}
