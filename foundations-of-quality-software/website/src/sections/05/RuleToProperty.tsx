// "Rule to property": a function's two written rules, a faulty implementation, and four candidate
// properties. The room predicts which candidate states both rules and which ones catch the fault,
// then sees each candidate's real result, captured from Effect's checker in Node (snippet
// 05/rule-to-property).
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface CandidateResult {
  readonly id: string
  /** "held", or the shrunk input it failed on. */
  readonly held: boolean
  readonly shrunk?: string
  readonly runs?: string
}

const WHY: Record<string, string> = {
  A: "It compares firstSeen with a copy of its own code, so it agrees with the code, wrong or right. It states no rule at all.",
  B: "Too weak: almost any function that drops values passes it. It says nothing about which values or in what order.",
  C: "It states rule 1 only. The faulty version keeps every value once, so rule 1 holds; the order is never checked.",
  D: "It states both rules, so it is the only one that can notice the order is wrong.",
}

export default function RuleToProperty({ fnHtml, candidatesHtml, results }: { fnHtml: string; candidatesHtml: string; results: ReadonlyArray<CandidateResult> }) {
  const [shown, setShown] = useState(false)
  const caught = results.filter((r) => !r.held).map((r) => r.id)
  return (
    <div class="rtp">
      <div class="rtp-cols">
        <div class="code"><div class="code-head"><span class="code-file">first-seen.ts: the rules and a faulty implementation</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: fnHtml }} /></div>
        <div class="code"><div class="code-head"><span class="code-file">Four candidate properties</span></div><div class="code-body" dangerouslySetInnerHTML={{ __html: candidatesHtml }} /></div>
      </div>
      {!shown ? (
        <PredictButton prompt="Which candidate states both written rules? Each is checked on 100 lists of values from 0 to 3 against this faulty firstSeen: which ones catch it?" label="Run all four" onReveal={() => setShown(true)} />
      ) : (
        <div class="rtp-out" aria-live="polite">
          <p class="gen-answer">
            <strong>Only D states both rules, and only {caught.length === 1 ? caught[0] : caught.join(" and ")} {caught.length === 1 ? "catches" : "catch"} the faulty version.</strong> The other three held on every input, although the code is wrong.
          </p>
          <ul class="rtp-list">
            {results.map((r) => (
              <li key={r.id} class={r.held ? "is-held" : "is-caught"}>
                <Icon name={r.held ? "check" : "cross"} />
                <span>
                  <strong>{r.id}: {r.held ? "held" : `failed, shrunk to ${r.shrunk ?? "?"}`}.</strong> {WHY[r.id] ?? ""}
                </span>
              </li>
            ))}
          </ul>
          <p class="caption">The shrunk input shows the fault: firstSeen should give the values in the order they first appear, and it keeps them in the order they last appear. Start every property from the written rule, one claim per rule, never from the code.</p>
        </div>
      )}
    </div>
  )
}
