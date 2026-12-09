// The error type as a union the compiler tracks. Three calls, each with its own error. Composing
// them puts all three in E. Each handler takes one out. The result is declared Effect<Quote>,
// which demands that E be never, so tsc names whatever is left. Every view is tsc 7's real output
// for that combination of handlers. A fourth switch shows the other direction: a handler for an
// error that is not in E, which tsc also refuses (view "extra").
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import type { Diagnostic } from "../../lib/snippets.ts"

export interface UnionView {
  readonly html: string
  readonly diagnostics: ReadonlyArray<Diagnostic>
  /** The tags still in E, read from tsc's message. Empty when it compiles. */
  readonly left: ReadonlyArray<string>
}

const calls = [
  { fn: "findCustomer", tag: "NotFound", key: "n" },
  { fn: "checkAddress", tag: "Invalid", key: "i" },
  { fn: "quoteShipping", tag: "Timeout", key: "t" },
] as const

export default function ErrorUnion({ setupHtml, views }: { setupHtml: string; views: Readonly<Record<string, UnionView>> }) {
  const [on, setOn] = useState<ReadonlyArray<string>>(["n", "i", "t"])
  const [unlocked, setUnlocked] = useState(false)
  const [extra, setExtra] = useState(false)
  const key = calls.map((c) => c.key).filter((k) => on.includes(k)).join("") || "none"
  const view = extra ? views["extra"] : views[key]
  if (!view) return null
  const toggle = (k: string) => setOn(on.includes(k) ? on.filter((x) => x !== k) : [...on, k])
  const clean = view.diagnostics.length === 0

  return (
    <div class="union">
      <div class="union-flow" aria-label="Three calls composed into one">
        {calls.map((c) => (
          <div key={c.key} class="union-call">
            <code class="union-fn">{c.fn}</code>
            <span class={`union-badge tag-${c.key}`}>{c.tag}</span>
            <button
              type="button"
              class={`btn btn-sm union-toggle ${on.includes(c.key) ? "is-on" : ""}`}
              role="switch"
              aria-checked={on.includes(c.key)}
              aria-label={`Handler for ${c.tag}`}
              disabled={!unlocked || extra}
              title={extra ? "Turn off the other-direction switch to use these" : undefined}
              onClick={() => toggle(c.key)}
            >
              <span class={`switch ${on.includes(c.key) ? "is-on" : ""}`} aria-hidden="true"><i /></span>
              {on.includes(c.key) ? "catchTag on" : "catchTag off"}
            </button>
          </div>
        ))}
        <div class={`union-result ${clean ? "is-clean" : "is-left"}`} aria-live="polite">
          <span class="union-result-label">{extra ? "E of findCustomer alone" : "E of the result"}</span>
          <span class="union-result-tags">
            {extra ? (
              <span class="union-badge tag-n">NotFound</span>
            ) : clean ? (
              <span class="union-badge tag-never">never</span>
            ) : (
              view.left.map((t, i) => (
                <span key={t} class="union-or">
                  {i > 0 && <span class="union-pipe">|</span>}
                  <span class={`union-badge tag-${calls.find((c) => c.tag === t)?.key ?? "x"}`}>{t}</span>
                </span>
              ))
            )}
          </span>
        </div>
      </div>

      {unlocked && <p class="union-hint">Click a <code>catchTag</code> button to remove that handler, and again to put it back.</p>}
      {unlocked && views["extra"] && (
        <div class="union-extra">
          <button type="button" class={`btn btn-sm union-toggle ${extra ? "is-on" : ""}`} role="switch" aria-checked={extra} onClick={() => setExtra(!extra)}>
            <span class={`switch ${extra ? "is-on" : ""}`} aria-hidden="true"><i /></span>
            The other direction: add <code>catchTag("Timeout")</code> to <code>findCustomer</code> alone
          </button>
        </div>
      )}
      {!unlocked && (
        <div class="code-controls">
          <PredictButton prompt="All three are handled. Turn one handler off: what will tsc say, and where?" label="Let me turn handlers off" onReveal={() => setUnlocked(true)} />
        </div>
      )}

      <div class="union-code">
        <details class="union-setup" open>
          <summary>The three calls, composed</summary>
          <div class="code"><div class="code-body" dangerouslySetInnerHTML={{ __html: setupHtml }} /></div>
        </details>
        <div class="code is-compiler-on">
          <div class="code-head">
            <span class="code-file">{extra ? "customer.ts" : "quote.ts"}</span>
            <span class={`code-status ${clean ? "is-clean" : "is-errors"}`}>
              <Icon name={clean ? "check" : "cross"} />
              {clean ? "No errors" : "1 error"}
            </span>
          </div>
          <div class="code-body" dangerouslySetInnerHTML={{ __html: view.html }} />
        </div>
        {unlocked && (
          <p class="reveal-answer union-verdict">
            {extra ? (
              <>tsc reports one error, at line {view.diagnostics[0]?.line}, column {view.diagnostics[0]?.col}: the tag <code>"Timeout"</code>. <code>findCustomer</code> can fail only with <code>NotFound</code>, so a handler for <code>Timeout</code> there has nothing to handle, and tsc refuses it. A handler left behind after an error was removed, or one with a misspelt tag, cannot sit in the code unnoticed.</>
            ) : clean ? (
              <>No errors: every expected error is handled, so the result's <code>E</code> is <code>never</code>, as the declared type <code>Effect.Effect&lt;Quote&gt;</code> requires.</>
            ) : (
              <>tsc reports one error, at line {view.diagnostics[0]?.line}, column {view.diagnostics[0]?.col}: the declaration of <code>quote</code>. Its declared type allows no expected errors, but <code>{view.left.join(" | ")}</code> {view.left.length === 1 ? "is" : "are"} still unhandled. The message prints Effect's full type, <code>Effect&lt;A, E, R&gt;</code>: the third parameter lists the services the effect needs, and <code>never</code> there means none.</>
            )}
          </p>
        )}
        {!clean && (
          <ol class="code-problems">
            {view.diagnostics.map((d, i) => (
              <li key={i}>
                <span class="code-problem">
                  <span class="code-problem-where">{d.line}:{d.col}</span>
                  <span class="code-problem-code">{d.code}</span>
                  <span class="code-problem-msg">{d.message}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
