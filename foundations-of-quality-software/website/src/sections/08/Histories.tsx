// Thousands of histories a second. A real property test runs here, in the browser: random command
// sequences from fixed seeds, folded through the seat machine, three rules checked after every
// step. Against the loosened machine one sequence fails, shrinks, and replays from its seed.
import { useEffect, useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { decide, type Command } from "../../snippets/08/seat.ts"
import { decideWrong } from "../../snippets/08/seat-wrong.ts"
import { check, generate, invariants, shrink, type Decide, type Failure } from "./pbt.ts"

const SEED = 42
const SIZE = 12
const RUNS = 20_000
const CHUNK = 400

type Machine = "rules" | "wrong"
const machines: Record<Machine, Decide> = { rules: decide, wrong: decideWrong }
const text = (c: Command) => `${c._tag}(${c.who === "ana" ? "Ana" : "Ben"})`

interface State {
  readonly ran: number
  readonly ms: number
  readonly failure: Failure | null
  readonly seed: number | null
  readonly running: boolean
}
const idle: State = { ran: 0, ms: 0, failure: null, seed: null, running: false }

export default function Histories() {
  const [machine, setMachine] = useState<Machine>("rules")
  const [state, setState] = useState<State>(idle)
  const [shrinkShown, setShrinkShown] = useState(0)
  const [replayed, setReplayed] = useState<Failure | null | undefined>(undefined)
  const frame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const run = () => {
    const decideFn = machines[machine]
    setShrinkShown(0)
    setReplayed(undefined)
    let ran = 0
    let ms = 0
    const tick = () => {
      const started = performance.now()
      let failure: Failure | undefined
      let seed = 0
      const end = Math.min(RUNS, ran + CHUNK)
      while (ran < end) {
        seed = SEED + ran
        failure = check(decideFn, generate(seed, SIZE))
        ran++
        if (failure) break
      }
      ms += performance.now() - started
      const done = failure !== undefined || ran >= RUNS
      setState({ ran, ms, failure: failure ?? null, seed: failure ? seed : null, running: !done })
      if (!done) frame.current = requestAnimationFrame(tick)
    }
    setState({ ...idle, running: true })
    frame.current = requestAnimationFrame(tick)
  }

  const pick = (m: Machine) => {
    cancelAnimationFrame(frame.current)
    setMachine(m)
    setState(idle)
    setShrinkShown(0)
    setReplayed(undefined)
  }

  const steps = state.failure ? shrink(machines[machine], state.failure) : []
  const smallest = steps.at(-1)
  const rate = state.ms > 0 ? Math.round((state.ran / state.ms) * 1000) : 0
  const started = state.ran > 0 || state.running

  return (
    <div class="hs">
      <div class="hs-pick" role="group" aria-label="Which machine to test">
        <button type="button" class="btn" aria-pressed={machine === "rules"} onClick={() => pick("rules")}>The rules as written</button>
        <button type="button" class="btn" aria-pressed={machine === "wrong"} onClick={() => pick("wrong")}>One check loosened</button>
      </div>

      <div class="hs-board">
        <div class="hs-count card">
          <p class="hs-big" aria-live="polite">{state.ran.toLocaleString("en-US")}</p>
          <p class="hs-sub">histories of up to {SIZE} commands</p>
          {state.ran > 0 && !state.running && (
            <p class="hs-rate">
              {state.ms < 1 ? "in under 1 ms" : `in ${Math.round(state.ms)} ms`}
              {rate > 0 && state.ran > 1000 ? `, about ${rate.toLocaleString("en-US")} a second` : ""}. Measured in this browser, just now.
            </p>
          )}
        </div>
        <ul class="hs-rules card">
          {invariants.map((inv) => {
            const broken = state.failure?.invariant.id === inv.id
            const status = !started ? "idle" : broken ? "bad" : "good"
            return (
              <li key={inv.id} class={`hs-rule is-${status}`}>
                <span class="hs-icon">{status === "idle" ? null : <Icon name={broken ? "cross" : "check"} />}</span>
                <span>{inv.text}</span>
              </li>
            )
          })}
        </ul>
      </div>

      <div class="code-controls">
        {!started ? (
          <PredictButton
            key={machine}
            prompt={machine === "rules" ? `With the rules as written, ${RUNS.toLocaleString("en-US")} random histories. Will any of them break a rule?` : "How many histories until one breaks a rule?"}
            label="Run"
            onReveal={run}
          />
        ) : (
          <button type="button" class="btn btn-quiet" onClick={() => pick(machine)} disabled={state.running}>
            <Icon name="restart" />
            Reset
          </button>
        )}
      </div>

      {state.failure && smallest && (
        <div class="hs-fail card">
          <p class="hs-fail-head">
            <span class="stamp stamp-bad"><Icon name="cross" />Failed</span>
            History {state.ran.toLocaleString("en-US")} broke “{state.failure.invariant.text.toLowerCase()}” after {state.failure.at + 1} of {state.failure.commands.length} commands.
          </p>
          <ol class="hs-shrink">
            {steps.slice(0, shrinkShown + 1).map((s, i) => (
              <li key={i} class={i === steps.length - 1 && shrinkShown >= steps.length - 1 ? "is-final" : ""}>
                <span class="hs-len">{s.commands.length}</span>
                <code>{s.commands.map(text).join("  ")}</code>
              </li>
            ))}
          </ol>
          <div class="hs-actions">
            {shrinkShown < steps.length - 1 ? (
              <>
                <button type="button" class="btn btn-primary" onClick={() => setShrinkShown((n) => n + 1)}>
                  <Icon name="step" />
                  Shrink one step
                </button>
                <button type="button" class="btn btn-quiet" onClick={() => setShrinkShown(steps.length - 1)}>Shrink all the way</button>
              </>
            ) : (
              <>
                <p class="hs-token">
                  Replay: <code>seed {state.seed}</code>
                </p>
                <button type="button" class="btn" onClick={() => setReplayed(state.seed === null ? null : (check(machines[machine], generate(state.seed, SIZE)) ?? null))}>
                  <Icon name="play" />
                  Replay that seed
                </button>
              </>
            )}
          </div>
          {replayed !== undefined && (
            <p class="hs-replayed" aria-live="polite">
              {replayed
                ? `Same ${replayed.commands.length} commands, same failure after command ${replayed.at + 1}. A pure machine replays exactly.`
                : "It passed this time."}
            </p>
          )}
        </div>
      )}
      {!state.running && state.ran >= RUNS && !state.failure && (
        <p class="hs-pass"><span class="stamp stamp-good"><Icon name="check" />Passed</span> No history broke a rule.</p>
      )}
    </div>
  )
}
