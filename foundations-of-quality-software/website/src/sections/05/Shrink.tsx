// Shrinking, step by step. A 60-number list fails a property; the site's shrinker (pbt.ts) keeps
// the first smaller candidate that still fails, until none does. Seeded, so it replays exactly.
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { array, between, int, prng, shrink, show } from "./pbt.ts"

const SEED = 2
/** The default sort compares numbers as strings. */
const ordered = (xs: ReadonlyArray<number>) => xs.toSorted().every((x, i, ys) => i === 0 || (ys[i - 1] ?? x) <= x)

function start(seed: number): Array<number> {
  const random = prng(seed)
  return Array.from({ length: 60 }, () => between(random, -99, 99))
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

export default function Shrink() {
  const original = useMemo(() => start(SEED), [])
  const result = useMemo(() => shrink(array(int(100), 60), ordered, original), [original])
  const [unlocked, setUnlocked] = useState(false)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const last = result.steps.length

  useEffect(() => {
    if (!playing) return
    if (at >= last) {
      setPlaying(false)
      return
    }
    timer.current = window.setTimeout(() => setAt((n) => n + 1), 260)
    return () => window.clearTimeout(timer.current)
  }, [playing, at, last])

  const value = at === 0 ? original : (result.steps[at - 1]?.value ?? original)
  const tried = result.steps.slice(0, at).reduce((n, s) => n + s.tried, 0)
  const play = () => {
    if (reducedMotion()) setAt(last)
    else {
      if (at >= last) setAt(0)
      setPlaying(true)
    }
  }

  return (
    <div class="shr">
      <div class="shr-head">
        <p class="shr-prop">
          Property: <code>xs.toSorted()</code> puts the numbers in order. Seed <code>{SEED}</code>.
        </p>
        <div class="shr-meter" aria-hidden="true">
          <span style={{ width: `${(value.length / original.length) * 100}%` }} />
        </div>
        <p class="shr-stats" aria-live="polite">
          <strong>{value.length}</strong> {value.length === 1 ? "number" : "numbers"} · step <strong>{at}</strong> of {unlocked ? last : "?"} · {tried} candidates tried
        </p>
      </div>
      <pre class={`shr-value ${at === last && unlocked ? "is-final" : ""}`}>{show(value)}</pre>
      <p class="shr-sorted">
        <code>toSorted()</code> gives <code>{show(value.toSorted())}</code>{" "}
        <span class="stamp stamp-bad">
          <Icon name="cross" /> still out of order
        </span>
      </p>
      <div class="code-controls">
        {!unlocked ? (
          <PredictButton prompt="This list of 60 numbers fails. How short will the shrinker get it?" label="Shrink" onReveal={() => { setUnlocked(true); play() }} />
        ) : (
          <>
            <button type="button" class="btn btn-primary" onClick={play} disabled={playing}>
              <Icon name="play" /> {at >= last ? "Again" : "Play"}
            </button>
            <button type="button" class="btn" onClick={() => { setPlaying(false); setAt((n) => Math.min(last, n + 1)) }} disabled={at >= last}>
              <Icon name="step" /> Step
            </button>
            <button type="button" class="btn btn-quiet" onClick={() => { setPlaying(false); setAt(0) }} disabled={at === 0}>
              <Icon name="restart" /> Restart
            </button>
          </>
        )}
      </div>
      {unlocked && at >= last && (
        <p class="shr-done">
          <strong>From {original.length} numbers to {value.length}: <code>{show(value)}</code>, after {last} steps and {tried} candidates.</strong> No smaller candidate fails. The default sort compares numbers as text, so <code>{show(value)}</code> comes back as <code>{show(value.toSorted())}</code>. Seed {SEED} gives the same list and the same {last} steps every time.
        </p>
      )}
    </div>
  )
}
