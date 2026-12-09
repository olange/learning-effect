// One function, made to compile four ways. Each version passes tsc, and each one crashes when it
// meets the input the compiler warned about. The output is what Node printed when the site was built.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface Hatch {
  readonly id: string
  readonly label: string
  readonly html: string
  readonly diagnostics: number
  readonly stdout: string
  readonly error: string | null
}

export default function ForgedProofs({ hatches }: { hatches: ReadonlyArray<Hatch> }) {
  const [ran, setRan] = useState(false)
  const crashed = hatches.filter((h) => h.error !== null).length
  return (
    <div class="hatches">
      <div class="hatch-grid">
        {hatches.map((h) => (
          <div key={h.id} class="hatch card">
            <div class="hatch-head">
              <code class="hatch-label">{h.label}</code>
              <span class={`stamp ${h.diagnostics === 0 ? "stamp-good" : "stamp-bad"}`}>
                <Icon name={h.diagnostics === 0 ? "check" : "cross"} />
                {h.diagnostics === 0 ? "compiles" : `${h.diagnostics} error`}
              </span>
            </div>
            <div class="hatch-code code is-marks-on" dangerouslySetInnerHTML={{ __html: h.html }} />
            <p class="hatch-forged">The highlighted line silences the compiler instead of handling the missing address</p>
            <pre class={`hatch-out ${ran ? "is-ran" : ""}`} aria-live="polite">
              {ran ? (
                <>
                  <span class="run-line tone-out">{h.stdout}</span>
                  {h.error && <span class="run-line tone-err">{h.error}</span>}
                </>
              ) : (
                <span class="run-line tone-muted">Not run yet</span>
              )}
            </pre>
          </div>
        ))}
      </div>
      {ran && (
        <p class="reveal-answer">
          {crashed === hatches.length ? <strong>All {hatches.length} crash.</strong> : <strong>{crashed} of {hatches.length} crash.</strong>} Each version prints Livorno for Ada, whose record has an address, and then throws a <code>TypeError</code> on Grace, whose record has none. Silencing the compiler does not add the missing address: the compiler's warning was about exactly this input.
        </p>
      )}
      <div class="code-controls">
        {!ran ? (
          <PredictButton prompt="Each version compiles. Which of them crash on Grace, who has no address?" label="Run all four" onReveal={() => setRan(true)} />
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
