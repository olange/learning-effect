// The failed checkouts in the teaching dataset, by the error.type of the step that failed. Most are
// refusals the shop is meant to make. Hiding them leaves the one kind that is a bug.
import { useState } from "preact/hooks"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { errorKinds, traces } from "./traces.ts"

export default function ErrorKinds() {
  const all = traces()
  const [shown, setShown] = useState(false)
  const [hideExpected, setHideExpected] = useState(false)
  const counts = errorKinds.map((k) => ({ ...k, n: all.filter((t) => t.fields["failed.step"] === k.type).length }))
  const failed = counts.reduce((s, k) => s + k.n, 0)
  const max = Math.max(...counts.map((k) => k.n))
  const bugs = counts.filter((k) => !k.expected).reduce((s, k) => s + k.n, 0)
  const bugTypes = counts.filter((k) => !k.expected).map((k) => k.type).join(" and ")
  const expectedNames = counts.filter((k) => k.expected).map((k) => `${k.n} ${k.type}`).join(", ")
  const rows = counts.filter((k) => !hideExpected || !k.expected).sort((a, b) => b.n - a.n)

  if (!shown) {
    return <PredictButton prompt={`${failed} of ${all.length} checkouts failed. How many of those ${failed} are bugs?`} label="Break them down by error.type" onReveal={() => setShown(true)} />
  }
  return (
    <div class="ek card">
      <p class="ek-answer"><strong>{bugs} of the {failed}: the {bugTypes} crashes.</strong> The other {failed - bugs} are the shop following its rules: {expectedNames}.</p>
      <div class="ek-head">
        <p class="ek-total"><strong>{hideExpected ? rows.reduce((s, k) => s + k.n, 0) : failed}</strong> failed checkouts{hideExpected ? ", with the expected refusals hidden" : ""}</p>
        <button type="button" class="btn" aria-pressed={hideExpected} onClick={() => setHideExpected(!hideExpected)}>Hide expected refusals</button>
      </div>
      <div class="ek-rows">
        {rows.map((k) => (
          <div key={k.type} class={`ek-row ${k.expected ? "is-expected" : "is-bug"}`}>
            <span class="ek-type"><code>{k.type}</code></span>
            <span class="ek-track">
              <span class="ek-fill" style={{ width: `${(k.n / max) * 100}%` }} />
              <span class="ek-n">{k.n}</span>
            </span>
            <span class={`stamp ${k.expected ? "stamp-good" : "stamp-bad"}`}>{k.expected ? "expected" : "bug"}</span>
            <span class="ek-meaning">{k.meaning}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
