// A gallery of kinds of tests, each with a small demo that runs in the page. The demos test the
// late-fee function from the mutation demo (src/snippets/03/late-fee.ts), not exercise code.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { lateFee } from "../../snippets/03/late-fee.ts"
import { onTabListKey } from "../../lib/tabs.ts"

export interface GalleryKind {
  readonly id: "example" | "table" | "golden" | "contract" | "characterization" | "regression"
  readonly name: string
  /** When it earns its place. HTML from inline(). */
  readonly when: string
  readonly html: string
}

const Verdict = ({ ok, text }: { ok: boolean; text?: string }) => (
  <span class={`stamp ${ok ? "stamp-good" : "stamp-bad"}`}>
    <Icon name={ok ? "check" : "cross"} />
    {text ?? (ok ? "pass" : "fail")}
  </span>
)

const num = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s))

function ExampleDemo() {
  const [expected, setExpected] = useState("175")
  const [ran, setRan] = useState(false)
  const want = num(expected)
  const got = lateFee(7)
  return (
    <div class="gal-demo">
      <label class="gal-field">
        <span>Expected <code>lateFee(7)</code></span>
        <input inputMode="numeric" value={expected} onInput={(e) => { setExpected(e.currentTarget.value); setRan(false) }} />
      </label>
      <button type="button" class="btn btn-primary" onClick={() => setRan(true)}>
        <Icon name="play" /> Run
      </button>
      <p class="gal-out" aria-live="polite">
        {ran && <><Verdict ok={want === got} /> {want === got ? `lateFee(7) is ${got}` : `expected ${expected || "nothing"}, got ${got}`}</>}
      </p>
    </div>
  )
}

function TableDemo() {
  const [rows, setRows] = useState<ReadonlyArray<{ days: number; fee: number }>>([
    { days: 0, fee: 0 },
    { days: 3, fee: 75 },
    { days: 30, fee: 500 },
  ])
  const [days, setDays] = useState("21")
  const [fee, setFee] = useState("525")
  const d = num(days)
  const f = num(fee)
  return (
    <div class="gal-demo">
      <table class="gal-table">
        <thead><tr><th>daysLate</th><th>fee</th><th>result</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{r.days}</td>
              <td>{r.fee}</td>
              <td><Verdict ok={lateFee(r.days) === r.fee} text={lateFee(r.days) === r.fee ? "pass" : `fail: got ${lateFee(r.days)}`} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div class="gal-row">
        <label class="gal-field gal-small"><span>daysLate</span><input inputMode="numeric" value={days} onInput={(e) => setDays(e.currentTarget.value)} /></label>
        <label class="gal-field gal-small"><span>fee</span><input inputMode="numeric" value={fee} onInput={(e) => setFee(e.currentTarget.value)} /></label>
        <button type="button" class="btn" disabled={d === null || f === null} onClick={() => d !== null && f !== null && setRows([...rows, { days: d, fee: f }])}>
          Add a row
        </button>
      </div>
    </div>
  )
}

const APPROVED = "Dear {member},\n{title} is {days} days late.\nThe fine is ${fee}."
const render = (template: string) =>
  template.replaceAll("{member}", "Bo").replaceAll("{title}", "Dune").replaceAll("{days}", "3").replaceAll("{fee}", (lateFee(3) / 100).toFixed(2))

function GoldenDemo() {
  const [approved, setApproved] = useState(APPROVED)
  const [template, setTemplate] = useState(APPROVED)
  const golden = render(approved).split("\n")
  const now = render(template).split("\n")
  const same = golden.join("\n") === now.join("\n")
  const length = Math.max(golden.length, now.length)
  const diff: Array<{ sign: " " | "-" | "+"; text: string }> = []
  for (let i = 0; i < length; i++) {
    const a = golden[i]
    const b = now[i]
    if (a === b && a !== undefined) diff.push({ sign: " ", text: a })
    else {
      if (a !== undefined) diff.push({ sign: "-", text: a })
      if (b !== undefined) diff.push({ sign: "+", text: b })
    }
  }
  return (
    <div class="gal-demo gal-golden">
      <label class="gal-field gal-wide">
        <span>The overdue notice's template, which the code fills in. Change a word, and the output stops matching the golden file: approve the change or reject it.</span>
        <textarea rows={3} value={template} onInput={(e) => setTemplate(e.currentTarget.value)} spellcheck={false} />
      </label>
      <div class="gal-diff" aria-live="polite">
        <p class="gal-diff-head">{same ? <Verdict ok text="matches the golden file" /> : <Verdict ok={false} text="differs from the golden file" />}</p>
        <pre>{diff.map((l, i) => <span key={i} class={`gal-diff-${l.sign === "-" ? "del" : l.sign === "+" ? "add" : "same"}`}>{l.sign} {l.text}{"\n"}</span>)}</pre>
      </div>
      <div class="gal-row">
        <button type="button" class="btn btn-primary" disabled={same} onClick={() => setApproved(template)}>Approve</button>
        <button type="button" class="btn" disabled={same} onClick={() => setTemplate(approved)}>Reject</button>
      </div>
    </div>
  )
}

function ContractDemo() {
  const [renamed, setRenamed] = useState(false)
  const [shown, setShown] = useState(false)
  const body = renamed ? { isbn: "978-0441013593", dueDate: "2026-12-20" } : { isbn: "978-0441013593", due: "2026-12-20" }
  const contractOk = "due" in body
  const fixture = { isbn: "978-0441013593", due: "2026-12-20" }
  return (
    <div class="gal-demo">
      <p class="gal-explain">A library app reads loans from a separate catalog service. The app's own tests do not call the catalog: they use a <em>fixture</em>, prepared input data that a test uses in place of the real system, written by hand to look like what the catalog sends. The contract test (the code above) calls the catalog itself and checks its answer against the schema the app decodes with.</p>
      <div class="gal-two">
        <div>
          <p class="gal-sub">The catalog sends</p>
          <pre class="gal-json">{JSON.stringify(body, null, 2)}</pre>
        </div>
        <div>
          <p class="gal-sub">The app tests' fixture, written by hand</p>
          <pre class="gal-json">{JSON.stringify(fixture, null, 2)}</pre>
        </div>
        <div class="gal-results" aria-live="polite">
          <p class="gal-sub">Tests</p>
          <p>App tests, on a fixture written by hand: {shown ? <Verdict ok /> : <span class="gal-muted">not run</span>}</p>
          <p>Contract test, on what the catalog sends: {shown ? <Verdict ok={contractOk} text={contractOk ? "pass" : "fail: due is missing"} /> : <span class="gal-muted">not run</span>}</p>
        </div>
      </div>
      <div class="gal-row">
        <button type="button" class="btn" aria-pressed={renamed} onClick={() => { setRenamed(!renamed); setShown(false) }}>
          {renamed ? "Undo the rename" : "Rename due to dueDate in the catalog"}
        </button>
      </div>
      {shown && (
        <p class="reveal-answer">
          {renamed
            ? "Only the contract test goes red. The app tests still read the hand-written fixture, which has due, so they pass while the real catalog, which now sends dueDate, breaks the app."
            : "Both pass. The fixture and the catalog's answer both have isbn and due, which is what the app's schema expects."}
        </p>
      )}
      {!shown && <PredictButton key={String(renamed)} prompt={renamed ? "The catalog renamed a field. Which tests go red?" : "Nothing has changed yet. Which tests pass?"} label="Run both" onReveal={() => setShown(true)} />}
    </div>
  )
}

const legacyFee = (daysLate: number) => daysLate * 25
const PINNED = [-1, 0, 1, 99]

function CharacterizationDemo() {
  const [pinned, setPinned] = useState(false)
  const [refactored, setRefactored] = useState(false)
  const fn = refactored ? lateFee : legacyFee
  const changed = PINNED.filter((d) => legacyFee(d) !== lateFee(d))
  return (
    <div class="gal-demo">
      <div class="gal-two">
        <div>
          <p class="gal-sub">Today: <code>legacyFee</code></p>
          <pre class="gal-json">{`function legacyFee(daysLate: number): number {
  return daysLate * 25
}`}</pre>
        </div>
        <div>
          <p class="gal-sub">The change: <code>lateFee</code>, a rewrite that also adds a guard and a cap</p>
          <pre class="gal-json">{`function lateFee(daysLate: number): number {
  if (daysLate <= 0) return 0      // the guard
  const fee = daysLate * 25
  return Math.min(fee, 500)        // the cap
}`}</pre>
        </div>
      </div>
      <table class="gal-table">
        <thead><tr><th>daysLate</th><th>pinned</th><th>now</th></tr></thead>
        <tbody>
          {PINNED.map((d) => {
            const before = legacyFee(d)
            const now = fn(d)
            return (
              <tr key={d} class={pinned && refactored && before !== now ? "is-changed" : ""}>
                <td>{d}</td>
                <td>{pinned ? before : "–"}</td>
                <td>{pinned && refactored ? <>{now} {before !== now ? <Verdict ok={false} text="changed" /> : null}</> : now}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div class="gal-row">
        <button type="button" class="btn" disabled={pinned} onClick={() => setPinned(true)}>Pin today’s behaviour</button>
        {pinned && !refactored && <PredictButton prompt="The rewrite replaces legacyFee with lateFee: no fee for zero or negative days (the guard), and never more than 500 cents (the cap). How many of the four pinned rows change?" label="Apply the rewrite" onReveal={() => setRefactored(true)} />}
        {refactored && <button type="button" class="btn btn-quiet" onClick={() => { setRefactored(false); setPinned(false) }}><Icon name="restart" /> Start again</button>}
      </div>
      {refactored && (
        <p class="reveal-answer">
          {changed.length} of {PINNED.length} rows change: {changed.map((d) => `${d} days now costs ${lateFee(d)} instead of ${legacyFee(d)} (${d <= 0 ? "the guard" : "the cap"})`).join("; ")}. The characterization test shows you exactly these changes, so you can decide whether each one was meant.
        </p>
      )}
    </div>
  )
}

const BUGS = [
  { id: "412", what: "fined for returning early", test: "lateFee(-3) is 0", check: (f: (d: number) => number) => f(-3) === 0, broken: (d: number) => d * 25 > 500 ? 500 : d * 25 },
  { id: "431", what: "no cap after 20 days", test: "lateFee(21) is 500", check: (f: (d: number) => number) => f(21) === 500, broken: (d: number) => (d <= 0 ? 0 : d * 25) },
] as const

function RegressionDemo() {
  const [undone, setUndone] = useState<string | null>(null)
  const bug = BUGS.find((b) => b.id === undone)
  const fn = bug ? bug.broken : lateFee
  return (
    <div class="gal-demo">
      <ul class="gal-bugs">
        {BUGS.map((b) => (
          <li key={b.id}>
            <span class="gal-bug-id">#{b.id}</span>
            <span>{b.what}</span>
            <code>{b.test}</code>
            <Verdict ok={b.check(fn)} />
            <button type="button" class="btn btn-quiet" aria-pressed={undone === b.id} onClick={() => setUndone(undone === b.id ? null : b.id)}>
              {undone === b.id ? "Restore the fix" : "Undo the fix"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

const DEMOS: Record<GalleryKind["id"], () => preact.JSX.Element> = {
  example: ExampleDemo,
  table: TableDemo,
  golden: GoldenDemo,
  contract: ContractDemo,
  characterization: CharacterizationDemo,
  regression: RegressionDemo,
}

export default function Gallery({ kinds }: { kinds: ReadonlyArray<GalleryKind> }) {
  const [index, setIndex] = useState(0)
  const kind = kinds[index]
  if (!kind) return null
  const Demo = DEMOS[kind.id]
  return (
    <div class="gal">
      <div class="tabs gal-tabs" role="tablist" aria-label="Kinds of test" onKeyDown={onTabListKey}>
        {kinds.map((k, i) => (
          <button key={k.id} type="button" role="tab" id={`gal-tab-${k.id}`} aria-selected={i === index} tabIndex={i === index ? 0 : -1} aria-controls="gal-panel" class="tab gal-tab" onClick={() => setIndex(i)}>
            {k.name}
          </button>
        ))}
      </div>
      <div class="gal-panel card" id="gal-panel" role="tabpanel" aria-labelledby={`gal-tab-${kind.id}`}>
        <p class="gal-when" dangerouslySetInnerHTML={{ __html: kind.when }} />
        <div class="gal-cols">
          <div class="code gal-code"><div class="code-body" dangerouslySetInnerHTML={{ __html: kind.html }} /></div>
          <Demo key={kind.id} />
        </div>
      </div>
    </div>
  )
}
