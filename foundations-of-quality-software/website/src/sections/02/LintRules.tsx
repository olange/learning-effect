// The rules that catch bugs: the short list behind this page's examples, and a few like them, each
// with what breaks without it. Rendered statically. The rest of the catalogue (every Effect rule the
// exercises run, mostly style) is counted, not listed, and linked to the tools' own documentation.
import type { LintRule } from "../../data/lintRules.ts"
import { inline } from "../../lib/inline.ts"

// Three style rules shown for contrast: each suggests another way to write the same code.
const styleExamples = ["effecttsgo/unnecessary-pipe", "effecttsgo/sync-to-succeed", "effecttsgo/unnecessary-effect-gen"]

export default function LintRules({ rules }: { rules: ReadonlyArray<LintRule> }) {
  const bugs = rules.filter((r) => r.breaks !== undefined)
  const styleRows = styleExamples.map((id) => rules.find((r) => r.id === id)).filter((r): r is LintRule => r !== undefined)
  const shown = [...bugs, ...styleRows]
  const style = rules.filter((r) => r.kind === "style").length
  return (
    <div class="rules">
      <div class="rules-scroll" tabIndex={0} aria-label="Rules">
        <table class="rules-table">
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">What it checks</th>
              <th scope="col">What breaks without it</th>
              <th scope="col">Needs types</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} class={r.breaks === undefined ? "rules-style" : ""}>
                <th scope="row"><code>{r.id}</code></th>
                <td dangerouslySetInnerHTML={{ __html: inline(r.summary) }} />
                {r.breaks === undefined ? (
                  <td class="rules-breaks rules-none" data-label="Without it">Nothing: a style rule, which catches no bug</td>
                ) : (
                  <td class="rules-breaks" data-label="Without it" dangerouslySetInnerHTML={{ __html: inline(r.breaks) }} />
                )}
                <td data-label="Needs types">{r.typeAware ? "Yes" : <span class="rules-no">No</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="rules-note">
        The exercises' linter is Oxlint, with Effect's own rules (the Effect Language Service) added. Together with the TypeScript rules that matter most with agents, that is {rules.length} rules. The first {bugs.length} here catch bugs; the last {styleRows.length}, greyed, are examples of the {style} style rules, which suggest a different way to write the same code and catch no bug. The full catalogues are in the tools' own documentation: <a href="https://oxc.rs/docs/guide/usage/linter/rules.html" rel="noreferrer">Oxlint's rules</a> and <a href="https://github.com/Effect-TS/language-service" rel="noreferrer">the Effect Language Service</a>.
      </p>
    </div>
  )
}
