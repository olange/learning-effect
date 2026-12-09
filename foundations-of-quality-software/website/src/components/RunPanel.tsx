// A scripted terminal. It plays a fixed trace line by line, so the instructor knows what will
// appear. Where the trace came from a real run (see `run` in src/lib/snippets.ts), say so.
import { useEffect, useRef, useState } from "preact/hooks"
import { Icon } from "./Icon.tsx"
import { PredictButton } from "./PredictReveal.tsx"

export interface RunLine {
  readonly text: string
  /** cmd: a command typed at the prompt. out: plain output. err and ok: failure and success. */
  readonly tone?: "cmd" | "out" | "err" | "ok" | "muted"
  /** Milliseconds to wait before this line. */
  readonly pause?: number
}

export interface RunPanelProps {
  lines: ReadonlyArray<RunLine>
  title?: string
  /** If set, the room predicts before the first play. */
  prompt?: string
  /** The play button's label. */
  label?: string
  /** A note under the panel, such as where the output came from. */
  note?: string
  /** The sentence that answers `prompt` in words, shown once the whole trace has played. */
  answer?: string
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

export default function RunPanel({ lines, title = "terminal", prompt, label = "Run", note, answer }: RunPanelProps) {
  const [shown, setShown] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [unlocked, setUnlocked] = useState(prompt === undefined)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!playing) return
    if (shown >= lines.length) {
      setPlaying(false)
      return
    }
    const line = lines[shown]
    const wait = line?.pause ?? (line?.tone === "cmd" ? 450 : 280)
    timer.current = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 120 : wait)
    return () => window.clearTimeout(timer.current)
  }, [playing, shown, lines])

  const play = () => {
    if (reducedMotion()) {
      setShown(lines.length)
      return
    }
    if (shown >= lines.length) setShown(0)
    setPlaying(true)
  }
  const finished = shown >= lines.length

  return (
    <div class="run">
      <div class="run-head">
        <span class="run-dots" aria-hidden="true"><i /><i /><i /></span>
        <span class="run-title">{title}</span>
        {playing && (
          <span class="run-status" role="status">
            <span class="run-spinner" aria-hidden="true" />
            Running
          </span>
        )}
      </div>
      <pre class="run-body" aria-live="polite">
        {shown === 0 && <span class="run-line tone-muted">{unlocked ? `Press ${label}.` : "Guess first, then run."}</span>}
        {lines.slice(0, shown).map((line, i) => (
          <span key={i} class={`run-line tone-${line.tone ?? "out"}`}>
            {line.tone === "cmd" && <span class="run-prompt" aria-hidden="true">$ </span>}
            {line.text || " "}
          </span>
        ))}
        {playing && <span class="run-cursor" aria-hidden="true" />}
      </pre>
      <div class="run-controls">
        {!unlocked && prompt !== undefined ? (
          <PredictButton prompt={prompt} label={label} onReveal={() => { setUnlocked(true); play() }} />
        ) : (
          <>
            <button type="button" class="btn btn-primary" onClick={play} disabled={playing} aria-busy={playing}>
              {playing ? <span class="run-spinner" aria-hidden="true" /> : <Icon name="play" />}
              {playing ? "Running…" : finished && shown > 0 ? "Again" : label}
            </button>
            <button type="button" class="btn" onClick={() => { setPlaying(false); setShown((n) => Math.min(lines.length, n + 1)) }} disabled={finished}>
              <Icon name="step" />
              Step
            </button>
            <button type="button" class="btn btn-quiet" onClick={() => { setPlaying(false); setShown(0) }} disabled={shown === 0}>
              <Icon name="restart" />
              Restart
            </button>
          </>
        )}
      </div>
      {answer && finished && shown > 0 && <p class="reveal-answer run-answer">{answer}</p>}
      {note && <p class="run-note">{note}</p>}
    </div>
  )
}
