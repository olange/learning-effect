// Be the compiler. The room hunts for type errors against a clock; the instructor clicks the
// lines people call out. Then "Show bugs" marks the real ones, and "Run the compiler" shows what
// tsc 7 says about the same file, with its measured time beside the room's.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import type { Diagnostic } from "../../lib/snippets.ts"

export interface BeTheCompilerProps {
  html: string
  diagnostics: ReadonlyArray<Diagnostic>
  /** Line numbers of the planted bugs, in marker order. */
  bugLines: ReadonlyArray<number>
  fileName: string
  tscSeconds: number
  tscSource: string
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

type Phase = "ready" | "hunting" | "stopped"

export default function BeTheCompiler({ html, diagnostics, bugLines, fileName, tscSeconds, tscSource }: BeTheCompilerProps) {
  const [phase, setPhase] = useState<Phase>("ready")
  const [started, setStarted] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [flags, setFlags] = useState<ReadonlyArray<number>>([])
  const [bugsShown, setBugsShown] = useState(false)
  const [compiled, setCompiled] = useState(false)
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (phase !== "hunting") return
    const id = window.setInterval(() => setElapsed(Date.now() - started), 200)
    return () => window.clearInterval(id)
  }, [phase, started])

  useLayoutEffect(() => {
    const lines = body.current?.querySelectorAll<HTMLElement>(".line") ?? []
    lines.forEach((line, i) => {
      line.classList.toggle("is-flagged", flags.includes(i + 1))
      line.classList.toggle("is-clickable", phase === "hunting")
    })
    for (const sq of body.current?.querySelectorAll<HTMLElement>(".sq") ?? []) {
      const d = diagnostics[Number((sq.dataset["d"] ?? "0").split(" ")[0])]
      if (d) sq.title = `${d.code}: ${d.message}`
    }
  }, [flags, phase, diagnostics])

  const onClick = (event: MouseEvent) => {
    if (phase !== "hunting") return
    const line = event.target instanceof Element ? event.target.closest(".line") : null
    if (!line || !body.current) return
    const n = Array.from(body.current.querySelectorAll(".line")).indexOf(line) + 1
    setFlags((f) => (f.includes(n) ? f.filter((x) => x !== n) : [...f, n]))
  }

  const start = () => {
    setStarted(Date.now())
    setElapsed(0)
    setPhase("hunting")
  }
  const stop = () => {
    setElapsed(Date.now() - started)
    setPhase("stopped")
  }
  const reset = () => {
    setPhase("ready")
    setFlags([])
    setElapsed(0)
    setBugsShown(false)
    setCompiled(false)
  }

  const hits = flags.filter((f) => bugLines.includes(f)).length
  const falseAlarms = flags.length - hits

  return (
    <div class="btc">
      <div class="btc-board">
        <div class="btc-clock">
          <span class="btc-who">The room</span>
          <span class="btc-time">{clock(elapsed)}</span>
          <span class="btc-sub">{phase === "ready" ? "not started" : `${flags.length} ${flags.length === 1 ? "line" : "lines"} called out`}</span>
        </div>
        <div class={`btc-clock btc-tsc ${compiled ? "is-on" : ""}`}>
          <span class="btc-who"><code>tsc</code></span>
          <span class="btc-time">{compiled ? `${tscSeconds.toFixed(1)} s` : "–"}</span>
          <span class="btc-sub">
            {compiled ? (
              <>
                {diagnostics.length} errors in this file · <a href={tscSource}>measured</a>
              </>
            ) : (
              "not run"
            )}
          </span>
        </div>
      </div>

      <div class={`code btc-code ${bugsShown ? "is-marks-on" : ""} ${compiled ? "is-compiler-on" : ""} ${phase === "hunting" ? "is-hunting" : ""}`}>
        <div class="code-head">
          <span class="code-file">{fileName}</span>
          {phase === "hunting" && <span class="btc-hint">Click a line to flag it</span>}
        </div>
        <div class="code-body" ref={body} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
      </div>

      <div class="code-controls btc-controls">
        {phase === "ready" && (
          <PredictButton prompt="How many bugs are hidden in this file? Count each mistake once." label="Start the clock" onReveal={start} />
        )}
        {phase === "hunting" && (
          <button type="button" class="btn btn-primary" onClick={stop}>
            <Icon name="pause" />
            Stop the clock
          </button>
        )}
        {phase === "stopped" && (
          <>
            <button type="button" class="btn" aria-pressed={bugsShown} onClick={() => setBugsShown(!bugsShown)}>
              <Icon name="eye" />
              Show bugs
            </button>
            <button type="button" class="btn btn-primary" onClick={() => setCompiled(true)} disabled={compiled}>
              <Icon name="bolt" />
              Run the compiler
            </button>
            <button type="button" class="btn btn-quiet" onClick={reset}>
              <Icon name="restart" />
              Again
            </button>
          </>
        )}
      </div>

      {bugsShown && (
        <p class="btc-score" aria-live="polite">
          {bugLines.length} bugs. The room called out {flags.length} {flags.length === 1 ? "line" : "lines"}: {hits} of the bugs
          {falseAlarms > 0 ? `, and ${falseAlarms} ${falseAlarms === 1 ? "line" : "lines"} with nothing wrong` : ""}.
        </p>
      )}

      {compiled && (
        <ol class="code-problems btc-problems" aria-label="tsc output">
          {diagnostics.map((d, i) => (
            <li key={i}>
              <span class="code-problem">
                <span class="code-problem-where">{fileName}:{d.line}:{d.col}</span>
                <span class="code-problem-code">{d.code}</span>
                <span class="code-problem-msg">{d.message}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
