// Two repairs of the same quantity parser. Both make the three known attacks pass. Then seven
// attacks neither repairer saw are run. Every verdict is Node's, from src/snippets/06/overfit.ts,
// captured when the site was built.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface Verdict {
  readonly input: string
  readonly expected: number | null
  readonly got: number | string | null
  readonly passed: boolean
}

export interface Repairer {
  readonly id: string
  readonly name: string
  readonly html: string
  readonly seen: ReadonlyArray<Verdict>
  readonly heldOut: ReadonlyArray<Verdict>
}

const show = (v: number | string | null) => (v === null ? "null" : String(v))

function Rows({ verdicts, ran }: { verdicts: ReadonlyArray<Verdict>; ran: boolean }) {
  return (
    <ul class="of-rows">
      {verdicts.map((v) => (
        <li key={v.input} class={`of-row ${!ran ? "" : v.passed ? "is-pass" : "is-fail"}`}>
          <code class="of-in">"{v.input}"</code>
          <span class="of-exp">expects <code>{show(v.expected)}</code></span>
          <span class="of-got">
            {ran ? (
              <>
                <Icon name={v.passed ? "check" : "cross"} />
                <code>{show(v.got)}</code>
              </>
            ) : <span class="aa-wait">not run</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

export default function Overfit({ repairers }: { repairers: ReadonlyArray<Repairer> }) {
  const [ran, setRan] = useState(false)
  return (
    <div class="of">
      <div class="of-cols">
        {repairers.map((r) => {
          const broken = r.heldOut.filter((v) => !v.passed).length
          return (
            <div key={r.id} class="of-col card">
              <p class="of-name">{r.name}</p>
              <div class="of-code code"><div class="code-body" dangerouslySetInnerHTML={{ __html: r.html }} /></div>
              <p class="of-sub">The three known attacks</p>
              <Rows verdicts={r.seen} ran />
              <p class="of-sub">
                Seven attacks it never saw
                {ran && <span class={`stamp ${broken === 0 ? "stamp-good" : "stamp-bad"}`}><Icon name={broken === 0 ? "check" : "cross"} />{broken} of {r.heldOut.length} still break it</span>}
              </p>
              <Rows verdicts={r.heldOut} ran={ran} />
            </div>
          )
        })}
      </div>
      {ran && (
        <p class="of-answer">
          <strong>
            {repairers.map((r) => {
              const broken = r.heldOut.filter((v) => !v.passed).length
              return `${broken} of ${r.heldOut.length} held-out attacks break “${r.name}”`
            }).join("; ")}.
          </strong>{" "}
          Both repairs passed the three known attacks; only the attacks neither repairer saw tell the patch from the rule.
        </p>
      )}
      <div class="code-controls">
        {!ran ? (
          <PredictButton prompt="Both are green on the known attacks. How many of the seven new ones break each repair?" label="Run the held-out attacks" onReveal={() => setRan(true)} />
        ) : (
          <button type="button" class="btn btn-quiet" onClick={() => setRan(false)}>
            <Icon name="restart" />
            Clear
          </button>
        )}
      </div>
    </div>
  )
}
