// When to run what. The room puts each check on a cadence. The slider sets how often an agent edits;
// the share of each edit loop spent on the "every edit" checks is computed from measured times.
import { useState } from "preact/hooks"
import ChartFrame, { type ChartSource } from "../../components/charts/ChartFrame.tsx"

export interface CadenceItem {
  readonly id: string
  readonly label: string
  /** The time used in the sum: the top of the measured range, in seconds. */
  readonly seconds: number
  /** The measured time as shown, such as "0.45 s" or "113–125 s". */
  readonly shown: string
  readonly reader?: boolean
}

const SLOTS = [
  { id: "edit", label: "On every edit" },
  { id: "done", label: "Before “done”" },
  { id: "push", label: "On push" },
  { id: "nightly", label: "Nightly" },
] as const
type SlotId = (typeof SLOTS)[number]["id"] | "tray"

/** Above this share of each loop, the "every edit" slot turns red. A choice, stated on the chart. */
const LIMIT = 0.25

export interface CadenceProps {
  items: ReadonlyArray<CadenceItem>
  sources: ReadonlyArray<ChartSource>
}

export default function Cadence({ items, sources }: CadenceProps) {
  const [place, setPlace] = useState<Record<string, SlotId>>(() => Object.fromEntries(items.map((i) => [i.id, "tray" as SlotId])))
  const [held, setHeld] = useState<string | null>(null)
  const [perHour, setPerHour] = useState(30)

  const move = (id: string, to: SlotId) => {
    setPlace({ ...place, [id]: to })
    setHeld(null)
  }
  const inSlot = (slot: SlotId) => items.filter((i) => place[i.id] === slot)
  const perEdit = inSlot("edit").reduce((sum, i) => sum + i.seconds, 0)
  const loop = 3600 / perHour
  const share = perEdit / loop
  const over = share > LIMIT

  const chip = (i: CadenceItem) => (
    <button
      key={i.id}
      type="button"
      class={`cad-chip ${i.reader ? "is-reader" : ""}`}
      draggable
      aria-pressed={held === i.id}
      onDragStart={(e) => {
        e.dataTransfer?.setData("text/plain", i.id)
        setHeld(i.id)
      }}
      onClick={() => setHeld(held === i.id ? null : i.id)}
    >
      <span class="cad-chip-label">{i.label}</span>
      <span class="cad-chip-time">{i.shown}</span>
    </button>
  )

  const zone = (slot: SlotId, label: string) => (
    <div
      key={slot}
      class={`cad-slot ${slot === "edit" && over ? "is-over" : ""} ${slot === "tray" ? "cad-tray" : ""}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const id = e.dataTransfer?.getData("text/plain")
        if (id) move(id, slot)
      }}
    >
      <button type="button" class="cad-slot-head" disabled={held === null} onClick={() => held && move(held, slot)}>
        <span>{label}</span>
        {held !== null && <span class="cad-put">Put here</span>}
      </button>
      <div class="cad-chips">{inSlot(slot).map(chip)}</div>
    </div>
  )

  return (
    <div class="cad">
      <div class="cad-ribbon">{SLOTS.map((s) => zone(s.id, s.label))}</div>
      {zone("tray", "Not placed yet")}
      <ChartFrame
        kind="computed"
        title="Time spent on the “every edit” checks"
        formula="share = (seconds per edit × edits per hour) ÷ 3600"
        note={`Each time is the top of its measured range. The bar turns red above ${LIMIT * 100}% of the loop, a line we chose.`}
        sources={sources}
      >
        <div class="cad-calc">
          <div class="slider">
            <label class="slider-label" for="cad-rate">Agent edits per hour</label>
            <input id="cad-rate" type="range" min={6} max={120} step={6} value={perHour} onInput={(e) => setPerHour(Number(e.currentTarget.value))} />
            <span class="slider-value">{perHour}</span>
          </div>
          <div class={`cad-meter ${over ? "is-over" : ""}`} role="img" aria-label={`${Math.round(share * 100)}% of each loop`}>
            <span style={{ width: `${Math.min(100, share * 100)}%` }} />
            <i style={{ left: `${LIMIT * 100}%` }} aria-hidden="true" />
          </div>
          <p class="cad-read">
            <strong>{perEdit.toFixed(perEdit < 10 ? 1 : 0)} s</strong> of checks in a loop of <strong>{loop.toFixed(0)} s</strong>:{" "}
            <strong class={over ? "cad-bad" : ""}>{Math.round(share * 100)}%</strong> of the time between two edits.
            {over && " The checks now slow the agent down."}
          </p>
        </div>
      </ChartFrame>
    </div>
  )
}
