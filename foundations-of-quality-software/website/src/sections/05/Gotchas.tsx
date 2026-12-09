// Gotchas, one tab each. Every demo runs in the page with the site's own generator (pbt.ts), from a
// shown seed, except the filtering tab's second panel, which is Effect's real output from Node.
import { useEffect, useRef, useState } from "preact/hooks"
import ChartFrame from "../../components/charts/ChartFrame.tsx"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { array, between, check, int, intIn, prng, show } from "./pbt.ts"
import { onTabListKey } from "../../lib/tabs.ts"
import { isOpenAt, minutesNow, shouldBeOpen, takesTheTime } from "../../snippets/05/time.ts"

export interface GotchasProps {
  filteredHtml: string
  builtHtml: string
  /** Effect's report for the filtered generator, captured from Node at build time. */
  effectReport: string
  /** Effect's result for the built generator, the same property, captured from Node at build time. */
  builtReport: string
  /** The Time tab's code, highlighted regions of src/snippets/05/time.ts. */
  timeHtml: { readonly rule: string; readonly shop: string; readonly clock: string; readonly input: string }
}

const TABS = [
  { id: "filter", name: "Filtering" },
  { id: "restate", name: "Restating the code" },
  { id: "bias", name: "Biased generators" },
  { id: "runs", name: "Sample size" },
  { id: "time", name: "Time" },
] as const
type Tab = (typeof TABS)[number]["id"]

const isPrime = (n: number) => {
  if (n < 2) return false
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false
  return true
}
const MAX_DISCARDS = 1000

function FilterDemo({ filteredHtml, builtHtml, effectReport, builtReport }: GotchasProps) {
  const [discards, setDiscards] = useState(0)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (!running) return
    const random = prng(7)
    let n = 0
    let found = 0
    const tick = () => {
      for (let k = 0; k < 40 && n < MAX_DISCARDS; k++) {
        const v = int(1000).generate(random, 1000)
        if (v > 1000 && isPrime(v)) found++
        else n++
      }
      setDiscards(n)
      if (n >= MAX_DISCARDS || found > 0) {
        setRunning(false)
        setDone(true)
      } else timer.current = window.setTimeout(tick, 30)
    }
    tick()
    return () => window.clearTimeout(timer.current)
  }, [running])
  return (
    <div class="got-demo">
      <div class="got-fix">
        <p class="got-text"><strong>The fix first: build the values you need.</strong> To test a rule about primes over 1,000, generate an index into a list of such primes, so every generated value is one.</p>
        <div class="code got-code"><div class="code-head"><span class="code-file">Build what you need</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: builtHtml }} /></div>
        <p class="got-sub">The property on the built generator, in Effect, from Node:</p>
        <pre class="got-pre">{builtReport}</pre>
        <p class="got-verdict got-ok-line"><Icon name="check" /> Every generated input reached the property, and no value was thrown away.</p>
      </div>
      <p class="got-text"><strong>Before: filter after generating</strong>, the property from the vote above. Run it and watch the discards.</p>
      <div class="code got-code"><div class="code-head"><span class="code-file">Filter after generating</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: filteredHtml }} /></div>
      <div class="got-meter-wrap">
        <p class="got-sub">Rejected values, this page's generator, seed 7. A discard is a generated value the filter threw away before it reached the property; the checker gives up after {MAX_DISCARDS}.</p>
        <div class="got-meter" role="img" aria-label={`${discards} of ${MAX_DISCARDS} discards`}><span style={{ width: `${(discards / MAX_DISCARDS) * 100}%` }} /></div>
        <p class="got-count"><strong>{discards}</strong> of {MAX_DISCARDS} discards{done ? " · 0 inputs reached the property" : ""}</p>
        {!done && !running && <PredictButton prompt="How many values get through before the property gives up?" label="Run it" onReveal={() => setRunning(true)} />}
        {done && (
          <>
            <p class="got-verdict"><Icon name="cross" /> Gave up. Not one input reached the property.</p>
            <p class="got-sub">The same in Effect, from Node. Effect counts the attempt that gives up, so it reports 1,001:</p>
            <pre class="got-pre">{effectReport}</pre>
          </>
        )}
      </div>
    </div>
  )
}

/** Wrong on purpose: refunds (negative amounts) are dropped. */
const total = (xs: ReadonlyArray<number>) => xs.reduce((sum, x) => sum + Math.max(0, x), 0)

function RestateDemo() {
  const [ran, setRan] = useState(false)
  const lists = array(int(100), 20)
  const restated = check(lists, (xs) => total(xs) === xs.reduce((sum, x) => sum + Math.max(0, x), 0), { seed: 11 })
  const rule = check(lists, (xs) => total([...xs, ...xs.map((x) => -x)]) === 0, { seed: 11 })
  return (
    <div class="got-demo">
      <pre class="got-pre got-src">{"// Meant to add up charges and refunds. It drops the refunds.\nconst total = (xs) => xs.reduce((sum, x) => sum + Math.max(0, x), 0)"}</pre>
      <div class="got-two">
        <div class="got-card">
          <p class="got-sub">Copied from the code</p>
          <code>{"total(xs) === xs.reduce((sum, x) => sum + Math.max(0, x), 0)"}</code>
          {ran && <p class={restated.ok ? "got-ok" : "got-bad"}>{restated.ok ? `Held for ${restated.runs} lists.` : "False."}</p>}
        </div>
        <div class="got-card">
          <p class="got-sub">Stated from the rule: a refund cancels its charge</p>
          <code>{"total([...xs, ...xs.map((x) => -x)]) === 0"}</code>
          {ran && <p class={rule.ok ? "got-ok" : "got-bad"}>{rule.ok ? `Held for ${rule.runs} lists.` : `False. Shrunk to ${show(rule.shrunk)}.`}</p>}
        </div>
      </div>
      {ran && (
        <p class="gen-answer">
          {!rule.ok && restated.ok
            ? "Only the property stated from the rule notices. The one copied from the code repeats the code's own mistake, so it agrees with the bug on every input."
            : `The property copied from the code ${restated.ok ? "held" : "failed"}; the one stated from the rule ${rule.ok ? "held" : "failed"}.`}
        </p>
      )}
      {!ran && <PredictButton prompt="total is wrong. Which of the two properties notices?" label="Run both, seed 11" onReveal={() => setRan(true)} />}
    </div>
  )
}

function duplicates(lo: number, hi: number, seed: number): number {
  const random = prng(seed)
  let withDup = 0
  for (let i = 0; i < 1000; i++) {
    const xs = Array.from({ length: 10 }, () => between(random, lo, hi))
    if (new Set(xs).size < xs.length) withDup++
  }
  return withDup
}

function BiasDemo() {
  const [ran, setRan] = useState(false)
  const wide = duplicates(0, 1_000_000_000, 5)
  const narrow = duplicates(0, 9, 5)
  return (
    <div class="got-demo">
      <p class="got-text">Two generators make 1,000 lists of ten numbers each, seed 5. One draws from 0 to a billion, the other from 0 to 9. Code that mishandles a repeated value only fails when a list has one.</p>
      {!ran ? (
        <PredictButton prompt="How many of the 1,000 lists from 0 to a billion contain a repeated number?" label="Generate both" onReveal={() => setRan(true)} />
      ) : (
        <div class="gen-hists got-hist">
          <p class="gen-answer">
            <strong>{wide === 0 ? "None" : wide} of the 1,000 lists drawn from 0 to a billion had a repeated number; {narrow.toLocaleString("en-US")} of the 1,000 drawn from 0 to 9 did.</strong> With ten draws from a billion values, a repeat has about a 1 in 22 million chance per list (45 pairs, each matching with chance 1 in a billion). With ten draws from ten values, a list without a repeat has a chance of about 4 in 10,000, so nearly every list has one.
          </p>
          <div>
            <div class="gen-bar"><span class="gen-bl">0 to a billion</span><span class="gen-track"><i style={{ width: `${wide / 10}%` }} /></span><span class="gen-n">{wide}</span></div>
            <div class="gen-bar"><span class="gen-bl">0 to 9</span><span class="gen-track"><i style={{ width: `${narrow / 10}%` }} /></span><span class="gen-n">{narrow}</span></div>
          </div>
          <p class="gen-note">Lists with a repeated number, of 1,000. Draw from a small set when collisions matter.</p>
        </div>
      )}
    </div>
  )
}

function RunsDemo() {
  const [shown, setShown] = useState(false)
  const [runs, setRuns] = useState(100)
  const p = 1 - (1 - 1 / 1000) ** runs
  return (
    <div class="got-demo">
      {!shown ? (
        <PredictButton prompt="A bug shows up for 1 generated input in 1,000. One test run checks the property on 100 generated inputs. What are the odds that one test run sees the bug?" label="Work it out" onReveal={() => setShown(true)} />
      ) : (
        <ChartFrame kind="computed" title="Chance of hitting a 1-in-1,000 input at least once" formula="1 − (1 − 1/1000) ^ inputs per test run">
          <div class="slider">
            <label class="slider-label" for="got-runs">Inputs per test run</label>
            <input id="got-runs" type="range" min={10} max={5000} step={10} value={runs} onInput={(e) => setRuns(Number(e.currentTarget.value))} />
            <span class="slider-value">{runs.toLocaleString("en")}</span>
          </div>
          <div class="got-meter got-odds" role="img" aria-label={`${(p * 100).toFixed(1)}%`}><span style={{ width: `${p * 100}%` }} /></div>
          <p class="got-count"><strong>{(p * 100).toFixed(1)}%</strong> chance that one test run ({runs.toLocaleString("en")} inputs) sees the bug. Each test run starts from a new seed, so a rare case may show up one day and not the next.</p>
          <p class="got-text">About 10% at the default 100 inputs. The knob is the <code>runs</code> option: <code>Arbitrary.checkEffect(gen, property, {"{ runs: 1000 }"})</code> checks 1,000 inputs, which raises the chance to {((1 - (1 - 1 / 1000) ** 1000) * 100).toFixed(0)}% and makes the test run about ten times as long. Often the better fix is the generator, not the count: if the bug needs a repeated value, draw from a small set, as "Biased generators" shows, and nearly every input can reach it.</p>
        </ChartFrame>
      )}
    </div>
  )
}

const clock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`

function TimeDemo({ timeHtml }: GotchasProps) {
  const [now, setNow] = useState(10 * 60)
  const [ranSteady, setRanSteady] = useState(false)
  const [guessed, setGuessed] = useState(false)
  // The clock-reading check, run "at" the slider's time: minutesNow reads a Date set to that time.
  const at = new Date(2026, 0, 1, Math.floor(now / 60), now % 60)
  const flakyHolds = isOpenAt(minutesNow(at)) === shouldBeOpen(minutesNow(at))
  const steady = check(intIn(0, 24 * 60 - 1), takesTheTime, { seed: 3, runs: 200 })
  return (
    <div class="got-demo">
      <p class="got-text">A shop's opening rule, the shop's code, and the same check written two ways. Compare the shop's code with the rule before you run anything.</p>
      <div class="got-two">
        <div class="code got-code"><div class="code-head"><span class="code-file">time.ts: the rule</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: timeHtml.rule }} /></div>
        <div class="code got-code"><div class="code-head"><span class="code-file">time.ts: the shop</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: timeHtml.shop }} /></div>
      </div>
      <div class="got-two">
        <div class="code got-code"><div class="code-head"><span class="code-file">Check 1: reads the clock</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: timeHtml.clock }} /></div>
        <div class="code got-code"><div class="code-head"><span class="code-file">Check 2: takes the time as input</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: timeHtml.input }} /></div>
      </div>
      {!guessed && (
        <PredictButton prompt="Check 1 passes when run at 10:00. At which times of day would it fail, and what will check 2 find?" label="Run them" onReveal={() => setGuessed(true)} />
      )}
      {guessed && (
        <>
      <p class="got-text"><strong>Check 1 fails only when it happens to run between 23:00 and midnight; check 2 finds that hour whenever it runs.</strong> The shop's code is wrong on purpose, this example's own mistake: it stays open through the whole 23:00 hour, while the rule closes at 23:00. Move the slider to see check 1 change with the time of day.</p>
      <div class="slider">
        <label class="slider-label" for="got-now">The time you run the test</label>
        <input id="got-now" type="range" min={0} max={24 * 60 - 15} step={15} value={now} onInput={(e) => setNow(Number(e.currentTarget.value))} />
        <span class="slider-value">{clock(now)}</span>
      </div>
      <p class={flakyHolds ? "got-ok" : "got-bad"}>
        Check 1, run at {clock(now)}: {flakyHolds ? "passes. It checks only the time it was run at, and at this time the shop's code agrees with the rule." : "fails. The same test passed earlier in the day."}
      </p>
        </>
      )}
      {!guessed ? null : !ranSteady ? (
        <button type="button" class="btn btn-primary" onClick={() => setRanSteady(true)}>Run check 2 on 200 generated times, seed 3</button>
      ) : (
        <p class={steady.ok ? "got-ok" : "got-bad"}>
          {steady.ok ? `Held for ${steady.runs} generated times.` : `Check 2 fails, at whatever time you run it: on run ${steady.run}, at ${clock(steady.original)}, shrunk to ${clock(steady.shrunk)}, the first minute where the shop's code says open and the rule says closed. Its seed brings that failure back every time.`}
        </p>
      )}
      <p class="got-text">A property that reads the clock, the network or a global counter can pass now and fail tonight, and its seed will not bring the failure back. Make the time an input, and generate it. Effect's <code>TestClock</code>, a clock a test controls and moves forward by hand, does this for code that waits.</p>
    </div>
  )
}

export default function Gotchas(props: GotchasProps) {
  // Opens on "Restating the code": the Filtering tab runs the vote's property, so it stays closed
  // until someone chooses it, and the vote's answer is not on screen before the vote.
  const [tab, setTab] = useState<Tab>("restate")
  return (
    <div class="got">
      <div class="tabs p4-tabs" role="tablist" aria-label="Gotchas" onKeyDown={onTabListKey}>
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" id={`got-tab-${t.id}`} aria-selected={t.id === tab} tabIndex={t.id === tab ? 0 : -1} aria-controls="got-panel" class="tab p4-tab" onClick={() => setTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>
      <div class="card got-panel" id="got-panel" role="tabpanel" aria-labelledby={`got-tab-${tab}`}>
        {tab === "filter" && <FilterDemo {...props} />}
        {tab === "restate" && <RestateDemo />}
        {tab === "bias" && <BiasDemo />}
        {tab === "runs" && <RunsDemo />}
        {tab === "time" && <TimeDemo {...props} />}
      </div>
    </div>
  )
}
