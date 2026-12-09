// One file with four mistakes the compiler accepts. One prediction, then three results: tsc
// (nothing), the type-aware linter (four messages) and the program's output. All three are real,
// captured from tsc 7.0.2, the linter and Node when the site was built.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import type { Diagnostic } from "../../lib/snippets.ts"

export interface CodePart {
  /** The function this part shows, or "setup". */
  readonly name: string
  /** Highlighted with its lint diagnostics, which show only once lint has run. */
  readonly html: string
  readonly lint: ReadonlyArray<Diagnostic>
}

export interface CompilesWrongProps {
  fileName: string
  parts: ReadonlyArray<CodePart>
  tscCount: number
  /** What `node` printed. */
  output: ReadonlyArray<string>
  /** What each rule checks, by rule name, shown beside its message after the run. */
  notes?: Readonly<Record<string, string>>
}

export default function CompilesWrong({ fileName, parts, tscCount, output, notes = {} }: CompilesWrongProps) {
  const lint = parts.flatMap((p) => p.lint.map((d) => ({ ...d, where: p.name })))
  const [ran, setRan] = useState(false)
  return (
    <div class="cw">
      <div class={`code ${ran ? "is-compiler-on" : ""}`}>
        <div class="code-head">
          <span class="code-file">{fileName}</span>
          {ran && (
            <span class="code-status is-errors">
              <Icon name="cross" />
              lint: {lint.length} problems
            </span>
          )}
        </div>
        {parts.map((p) => (
          <div key={p.name} class="code-body cw-part" dangerouslySetInnerHTML={{ __html: p.html }} />
        ))}
      </div>
      {!ran ? (
        <div class="code-controls cw-controls">
          <PredictButton
            prompt="Three questions: how many lines will tsc flag, how many will the type-aware linter flag, and what will the program print for one paid and one refunded order?"
            label="Run tsc, lint and the program"
            onReveal={() => setRan(true)}
          />
        </div>
      ) : (
        <div class="cw-results" aria-live="polite">
          <p class="reveal-answer">
            <code>tsc</code> flags {tscCount === 0 ? "no lines" : `${tscCount} lines`}. The type-aware linter flags {lint.length} lines, one for each mistake. The program runs without an error and gets all four things wrong: it reports saving none of the orders, prints an empty invoice and an unreadable receipt, and sends nothing for the refunded order.
          </p>
          <div class="cw-result-row">
            <p class="cw-step"><span class="cw-n">1</span><code>tsc</code> in strict mode</p>
            <p class="cw-result"><Icon name="check" />{tscCount === 0 ? "No errors." : `${tscCount} errors.`}</p>
          </div>
          <div class="cw-result-row">
            <p class="cw-step"><span class="cw-n">2</span>The type-aware linter</p>
            <ol class="code-problems">
              {lint.map((d, i) => (
                <li key={i}>
                  <span class="code-problem">
                    <span class="code-problem-where">{d.where}</span>
                    <span class="code-problem-code">{d.code}</span>
                    <span class="code-problem-msg">{d.message.split("\n")[0]}</span>
                  </span>
                  {notes[d.code.replace(/^.*\//, "")] && <span class="cw-rule-note">The rule: {notes[d.code.replace(/^.*\//, "")]}</span>}
                </li>
              ))}
            </ol>
          </div>
          <div class="cw-result-row">
            <p class="cw-step"><span class="cw-n">3</span>The program</p>
            <div class="run">
              <pre class="run-body">
                <span class="run-line tone-cmd"><span class="run-prompt" aria-hidden="true">$ </span>node {fileName}</span>
                {output.map((line, i) => <span key={i} class="run-line tone-out">{line}</span>)}
              </pre>
            </div>
          </div>
          <div class="code-controls">
            <button type="button" class="btn btn-quiet" onClick={() => setRan(false)}>
              <Icon name="restart" />
              Clear
            </button>
            <span class="cw-note">Output captured from tsc, the linter and Node when the site was built.</span>
          </div>
        </div>
      )}
    </div>
  )
}
