// Two people try to hold the same seat. Each request reads the seat, spends 10 ms on a trip to the
// payment service, then writes what the rules decided from the seat it read. Drag Ben's request
// along the timeline: most start times are fine, and a narrow window gives two people the seat.
// The outcome is computed in the browser with the seat's real `step` function; the times are made up.
import { useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { initial, step, type Seat, type Who } from "../../snippets/08/seat.ts"

const SPAN = 100
const TRIP = 10
const ANA = 45
const MAX = SPAN - TRIP - 4

interface Outcome {
  readonly replies: Record<Who, "held" | "refused">
  /** The seat over time: when it changed, and to what. */
  readonly changes: ReadonlyArray<{ readonly at: number; readonly seat: Seat }>
  readonly reads: Record<Who, Seat>
}

/** Play both requests in time order. At the same moment, a write lands before a read. */
export function play(ana: number, ben: number): Outcome {
  const starts: Record<Who, number> = { ana, ben }
  const moments = (["ana", "ben"] as const).flatMap((who) => [
    { at: starts[who], who, kind: "read" as const },
    { at: starts[who] + TRIP, who, kind: "write" as const },
  ])
  moments.sort((a, b) => a.at - b.at || (a.kind === b.kind ? (a.who < b.who ? -1 : 1) : a.kind === "write" ? -1 : 1))
  let seat: Seat = initial
  const reads: Record<Who, Seat> = { ana: initial, ben: initial }
  const replies: Record<Who, "held" | "refused"> = { ana: "refused", ben: "refused" }
  const changes: Array<{ at: number; seat: Seat }> = [{ at: 0, seat }]
  for (const m of moments) {
    if (m.kind === "read") {
      reads[m.who] = seat
      continue
    }
    // The bug: the decision is made from the seat as it was read, 10 ms ago.
    const next = step(reads[m.who], { _tag: "Hold", who: m.who })
    if (next.result === "ok") {
      seat = next.seat
      changes.push({ at: m.at, seat })
      replies[m.who] = "held"
    }
  }
  return { replies, changes, reads }
}

const bad = (o: Outcome) => o.replies.ana === "held" && o.replies.ben === "held"
const pct = (t: number) => `${(t / SPAN) * 100}%`
const name = (who: Who) => (who === "ana" ? "Ana" : "Ben")
const seatText = (s: Seat) => (s._tag === "Free" ? "free" : `${s._tag === "Held" ? "held by" : "booked by"} ${name(s.by)}`)

function Request({ who, start, outcome }: { who: Who; start: number; outcome: Outcome }) {
  const read = outcome.reads[who]
  return (
    <>
      <span class="ln-seg ln-trip" style={{ left: pct(start), width: pct(TRIP) }} />
      <span class="ln-mark ln-read" style={{ left: pct(start) }} title={`Reads: ${seatText(read)}`}>
        <span class="ln-mark-label">read</span>
      </span>
      <span class="ln-mark ln-write" style={{ left: pct(start + TRIP) }}>
        <span class="ln-mark-label">write</span>
      </span>
    </>
  )
}

export default function Lanes() {
  const [ben, setBen] = useState(12)
  const [tried, setTried] = useState<ReadonlyArray<number>>([12])
  const [swept, setSwept] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const outcome = play(ANA, ben)
  const broken = bad(outcome)

  const move = (t: number) => {
    const clamped = Math.max(0, Math.min(MAX, Math.round(t)))
    setBen(clamped)
    setTried((list) => (list.includes(clamped) ? list : [...list, clamped]))
  }
  const fromPointer = (event: PointerEvent) => {
    const box = track.current?.getBoundingClientRect()
    if (!box) return
    move(((event.clientX - box.left) / box.width) * SPAN - TRIP / 2)
  }

  const allStarts = Array.from({ length: MAX + 1 }, (_, t) => t)
  const breaks = allStarts.filter((t) => bad(play(ANA, t)))
  const from = breaks[0] ?? 0
  const to = breaks.at(-1) ?? 0

  return (
    <div class="ln card">
      <div class="ln-grid">
        <span class="ln-who">Ana <span class="ln-sub">hold 12A</span></span>
        <div class="ln-track">
          <Request who="ana" start={ANA} outcome={outcome} />
        </div>

        <span class="ln-who">Ben <span class="ln-sub">hold 12A</span></span>
        <div
          ref={track}
          class="ln-track ln-drag"
          onPointerDown={(e) => {
            dragging.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            fromPointer(e)
          }}
          onPointerMove={(e) => dragging.current && fromPointer(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <Request who="ben" start={ben} outcome={outcome} />
          <span class="ln-handle" style={{ left: pct(ben + TRIP / 2) }} aria-hidden="true" />
        </div>

        <span class="ln-who">Seat 12A</span>
        <div class="ln-track ln-state">
          {outcome.changes.map((c, i) => {
            const end = outcome.changes[i + 1]?.at ?? SPAN
            return (
              <span key={i} class={`ln-seat ln-seat-${c.seat._tag.toLowerCase()}`} style={{ left: pct(c.at), width: pct(end - c.at) }}>
                {end - c.at > 12 ? seatText(c.seat) : ""}
              </span>
            )
          })}
        </div>

        <span class="ln-who ln-axis-label">ms</span>
        <div class="ln-axis" aria-hidden="true">
          {[0, 20, 40, 60, 80, 100].map((t) => (
            <span key={t} style={{ left: pct(t) }}>{t}</span>
          ))}
        </div>

        <span class="ln-who">Tried</span>
        <div class="ln-tried" aria-label="Start times tried for Ben">
          {swept && <span class="ln-window" style={{ left: pct(from), width: pct(to - from + 1) }} />}
          {tried.map((t) => {
            const isBad = bad(play(ANA, t))
            return (
              <span key={t} class={`ln-try ${isBad ? "is-bad" : "is-good"}`} style={{ left: pct(t) }} title={`Ben at ${t} ms: ${isBad ? "two holds" : "fine"}`}>
                <Icon name={isBad ? "cross" : "check"} />
              </span>
            )
          })}
        </div>
      </div>

      <label class="slider ln-slider">
        <span class="slider-label">Ben starts at</span>
        <input type="range" min={0} max={MAX} value={ben} onInput={(e) => move(Number(e.currentTarget.value))} />
        <output class="slider-value">{ben} ms</output>
      </label>

      <div class={`ln-result ${broken ? "is-bad" : "is-good"}`} aria-live="polite">
        <div class="ln-replies">
          <p><span class="ln-k">Ana is told</span> {outcome.replies.ana === "held" ? "you hold 12A" : "seat taken"}</p>
          <p><span class="ln-k">Ben is told</span> {outcome.replies.ben === "held" ? "you hold 12A" : "seat taken"}</p>
          <p><span class="ln-k">The seat says</span> {seatText(outcome.changes.at(-1)?.seat ?? initial)}</p>
        </div>
        <span class={`stamp ${broken ? "stamp-bad" : "stamp-good"}`}>
          <Icon name={broken ? "cross" : "check"} />
          {broken ? "Two people hold one seat" : "One hold, one refusal"}
        </span>
      </div>

      <div class="code-controls">
        {!swept ? (
          <PredictButton prompt="Point at every start time for Ben that breaks it. How wide is the window?" label="Try every start time" onReveal={() => setSwept(true)} />
        ) : (
          <p class="ln-note">
            Ben breaks it when he starts between {from} and {to} ms: {breaks.length} of the {allStarts.length} whole-millisecond start times the slider allows (0 to {MAX} ms). Each request reads the seat, then writes 10 ms later; if the other read lands in those 10 ms, both see a free seat.
          </p>
        )}
        {(swept || tried.length > 1) && (
          <button type="button" class="btn btn-quiet" onClick={() => { setTried([ben]); setSwept(false) }}>
            <Icon name="restart" />
            Clear
          </button>
        )}
      </div>
    </div>
  )
}
