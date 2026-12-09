// The Decider as a fold. Commands come in one at a time; `decide` turns each into one decision, and
// `evolve` applies it to the seat. The first step is worked; at every later step the room
// predicts the next seat before it is shown. Every value comes from the real functions.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { decide, type Decision, evolve, initial, type Command, type Seat, type Who } from "../../snippets/08/seat.ts"

const SCRIPT: ReadonlyArray<Command> = [
  { _tag: "Hold", who: "ana" },
  { _tag: "Hold", who: "ben" },
  { _tag: "Pay", who: "ben" },
  { _tag: "Pay", who: "ana" },
  { _tag: "Cancel", who: "ben" },
  { _tag: "Cancel", who: "ana" },
  { _tag: "Hold", who: "ben" },
]

const name = (who: Who) => (who === "ana" ? "Ana" : "Ben")
const commandText = (c: Command) => `${c._tag}(${name(c.who)})`
const decisionText = (d: Decision) => (d._tag === "SeatFreed" || d._tag === "Refused" ? d._tag : `${d._tag}(${name(d.by)})`)
const seatText = (s: Seat) => (s._tag === "Free" ? "Free" : `${s._tag}, ${name(s.by)}`)

const CHOICES: ReadonlyArray<Seat> = [
  { _tag: "Free" },
  { _tag: "Held", by: "ana" },
  { _tag: "Held", by: "ben" },
  { _tag: "Booked", by: "ana" },
  { _tag: "Booked", by: "ben" },
]
const same = (a: Seat, b: Seat) => seatText(a) === seatText(b)

/** Sent on each Step, with the seat before the row and its command; "The rules as a picture" plays it. */
export const SEAT_STEP = "workshop-08-seat-step"

interface Row {
  readonly command: Command
  readonly decision: Decision
  readonly after: Seat
}

const rows: ReadonlyArray<Row> = (() => {
  let seat = initial
  return SCRIPT.map((command) => {
    const decision = decide(seat, command)
    seat = evolve(seat, decision)
    return { command, decision, after: seat }
  })
})()

export default function DeciderFold() {
  const [done, setDone] = useState(0)
  const [guess, setGuess] = useState<Seat | null>(null)
  const [guesses, setGuesses] = useState<ReadonlyArray<Seat | null>>([])
  const next = rows[done]
  const before = done === 0 ? initial : (rows[done - 1]?.after ?? initial)

  const reveal = () => {
    setGuesses((g) => [...g, guess])
    setGuess(null)
    // The state picture above plays the same command, so its arrow lights up for this row.
    if (next) window.dispatchEvent(new CustomEvent(SEAT_STEP, { detail: { before, command: next.command } }))
    setDone((d) => d + 1)
  }

  return (
    <div class="df">
      <table class="df-table">
        <thead>
          <tr>
            <th scope="col">Command</th>
            <th scope="col"><code>decide</code> → decision</th>
            <th scope="col"><code>evolve</code> → seat</th>
          </tr>
        </thead>
        <tbody>
          <tr class="df-start">
            <td>start</td>
            <td />
            <td class="df-seat">{seatText(initial)}</td>
          </tr>
          {rows.map((row, i) => {
            const shown = i < done
            const g = guesses[i]
            return (
              <tr key={i} class={`${shown ? "is-shown" : ""} ${i === done ? "is-current" : ""}`}>
                <td><code>{commandText(row.command)}</code></td>
                <td class="df-events">
                  {shown ? <code>{decisionText(row.decision)}</code> : i === done ? "?" : ""}
                </td>
                <td>
                  <span class="df-seat">{shown ? seatText(row.after) : i === done ? "?" : ""}</span>
                  {shown && g && (
                    <span class={`df-guess ${same(g, row.after) ? "is-right" : "is-wrong"}`}>
                      <Icon name={same(g, row.after) ? "check" : "cross"} />
                      <span class="df-verdict">{same(g, row.after) ? "Right." : "Wrong."}</span> The room said {seatText(g)}.
                    </span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {next ? (
        <div class="df-next">
          {done === 0 ? (
            <>
              <p class="df-narrate">
                The first row is worked for you. The seat is free and Ana asks to hold it. <code>decide</code> checks the rules and returns one decision, <code>SeatHeld(Ana)</code>. <code>evolve</code> applies it to the seat.
              </p>
              <button type="button" class="btn btn-primary" onClick={reveal}>
                <Icon name="step" />
                Step
              </button>
            </>
          ) : (
            <>
              <p class="df-narrate">
                The seat is <strong>{seatText(before)}</strong>. Next: <code>{commandText(next.command)}</code>. Pick the room's answer.
              </p>
              <div class="df-choices" role="group" aria-label="The room's prediction">
                {CHOICES.map((c) => (
                  <button key={seatText(c)} type="button" class="btn" aria-pressed={guess !== null && same(guess, c)} onClick={() => setGuess(c)}>
                    {seatText(c)}
                  </button>
                ))}
              </div>
              <PredictButton key={done} prompt={`What is the seat after ${commandText(next.command)}?`} label="Step" onReveal={reveal} />
            </>
          )}
        </div>
      ) : (
        <div class="df-next">
          <p class="df-narrate">
            Seven commands in, one seat out. Run the same commands again and you get the same seat, every time.
          </p>
          <button type="button" class="btn btn-quiet" onClick={() => { setDone(0); setGuesses([]); setGuess(null) }}>
            <Icon name="restart" />
            Start over
          </button>
        </div>
      )}
    </div>
  )
}
