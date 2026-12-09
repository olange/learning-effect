// The seat's rules as a state diagram. Each button sends a command through the real `step`
// function; the arrow it takes lights up, and a refused command leaves the seat where it was.
import { useEffect, useState } from "preact/hooks"
import { SEAT_STEP } from "./DeciderFold.tsx"
import { Icon } from "../../components/Icon.tsx"
import { decide, evolve, initial, type Command, type Seat, type Who } from "../../snippets/08/seat.ts"

type Arrow = "hold" | "pay" | "release" | "cancel"

const name = (who: Who) => (who === "ana" ? "Ana" : "Ben")
const verb: Record<Command["_tag"], string> = { Hold: "holds", Pay: "pays", Release: "releases", Cancel: "cancels" }

function why(seat: Seat, command: Command): string {
  if (command._tag === "Hold") return `The seat is not free: it is ${seat._tag === "Held" ? "held" : "booked"} by ${seat._tag === "Free" ? "" : name(seat.by)}.`
  if (seat._tag === "Free") return "Nobody holds the seat."
  if (seat.by !== command.who) return `Only ${name(seat.by)} can do that.`
  if (command._tag === "Pay" || command._tag === "Release") return "Only a held seat can be paid for or released."
  return "Only a booked seat can be cancelled."
}

interface Entry {
  readonly command: Command
  readonly before: Seat
  readonly after: Seat
  readonly arrow: Arrow | null
}

export default function SeatDiagram() {
  const [seat, setSeat] = useState<Seat>(initial)
  const [log, setLog] = useState<ReadonlyArray<Entry>>([])
  const last = log.at(-1)

  const play = (from: Seat, command: Command) => {
    const decision = decide(from, command)
    const after = evolve(from, decision)
    const arrow: Arrow | null =
      decision._tag === "Refused" ? null : decision._tag === "SeatHeld" ? "hold" : decision._tag === "SeatBooked" ? "pay" : from._tag === "Held" ? "release" : "cancel"
    setLog((l) => [...l.slice(-4), { command, before: from, after, arrow }])
    setSeat(after)
  }
  const send = (command: Command) => play(seat, command)

  // Each Step in the Decider stepper below plays its row here, so its arrow lights up too.
  useEffect(() => {
    const onStep = (e: Event) => {
      const d = (e as CustomEvent<{ before: Seat; command: Command }>).detail
      play(d.before, d.command)
    }
    window.addEventListener(SEAT_STEP, onStep)
    return () => window.removeEventListener(SEAT_STEP, onStep)
  }, [])

  const node = (tag: Seat["_tag"], x: number, label: string) => {
    const here = seat._tag === tag
    return (
      <g class={`sd-node ${here ? "is-here" : ""}`}>
        <rect x={x - 62} y={88} width={124} height={54} rx={27} />
        <text x={x} y={113} text-anchor="middle" class="sd-node-name">{label}</text>
        <text x={x} y={133} text-anchor="middle" class="sd-node-by">{here && seat._tag !== "Free" ? `by ${name(seat.by)}` : ""}</text>
      </g>
    )
  }
  const lit = (a: Arrow) => (last?.arrow === a ? "is-lit" : "")

  return (
    <div class="sd">
      <svg class="sd-svg" viewBox="0 0 560 282" role="img" aria-label={`State diagram of one seat. The seat is ${seat._tag.toLowerCase()}.`}>
        <defs>
          <marker id="sd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" class="sd-head" />
          </marker>
        </defs>
        <g class={`sd-arrow ${lit("hold")}`}>
          <path d="M120 88 C150 40 220 40 240 86" marker-end="url(#sd-head)" />
          <text x="180" y="44" text-anchor="middle">hold</text>
        </g>
        <g class={`sd-arrow ${lit("release")}`}>
          <path d="M240 144 C220 176 150 176 120 144" marker-end="url(#sd-head)" />
          <text x="180" y="191" text-anchor="middle">release</text>
        </g>
        <g class={`sd-arrow ${lit("pay")}`}>
          <path d="M320 88 C350 40 420 40 440 86" marker-end="url(#sd-head)" />
          <text x="380" y="44" text-anchor="middle">pay</text>
        </g>
        <g class={`sd-arrow ${lit("cancel")}`}>
          <path d="M470 144 C440 275 120 275 90 146" marker-end="url(#sd-head)" />
          <text x="280" y="272" text-anchor="middle">cancel</text>
        </g>
        {node("Free", 90, "Free")}
        {node("Held", 280, "Held")}
        {node("Booked", 470, "Booked")}
      </svg>

      <div class="sd-controls">
        {(["ana", "ben"] as const).map((who) => (
          <div key={who} class="sd-row">
            <span class="sd-who">{name(who)}</span>
            {(["Hold", "Pay", "Release", "Cancel"] as const).map((tag) => (
              <button key={tag} type="button" class="btn" onClick={() => send({ _tag: tag, who })}>
                {tag}
              </button>
            ))}
          </div>
        ))}
        <button type="button" class="btn btn-quiet" onClick={() => { setSeat(initial); setLog([]) }} disabled={log.length === 0}>
          <Icon name="restart" />
          Start over
        </button>
      </div>

      <ol class="sd-log" aria-live="polite">
        {log.length === 0 && <li class="sd-empty">Send a command. The seat starts free.</li>}
        {log.map((e, i) => (
          <li key={`${log.length}-${i}`} class={e.arrow ? "is-ok" : "is-refused"}>
            <span class="sd-cmd">{name(e.command.who)} {verb[e.command._tag]}</span>
            {e.arrow ? (
              <span>
                <Icon name="check" /> {e.arrow}: now {e.after._tag.toLowerCase()}
                {e.after._tag === "Free" ? "" : ` by ${name(e.after.by)}`}
              </span>
            ) : (
              <span>
                <Icon name="cross" /> refused. {why(e.before, e.command)} Nothing changes.
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
