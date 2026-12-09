// A lesson turned into a rule, as a timeline the instructor steps through. The incident is made up
// for teaching; the last step's message is the linter's real output on the snippet.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import type { Diagnostic } from "../../lib/snippets.ts"
import { inline } from "../../lib/inline.ts"

export interface LessonsProps {
  html: string
  diagnostic: Diagnostic
}

const steps = [
  { when: "March", title: "Incident", text: "Customers are charged, but no receipt ever arrives. Nothing fails, and no log line mentions receipts." },
  { when: "March", title: "Postmortem", text: "The cause: `sendReceipt(email)` builds an Effect, a description of work, and nothing runs it. Without `yield*`, the receipt is described and dropped." },
  { when: "March", title: "A rule", text: "The team turns on Effect's `floating-effect` rule and fixes the other places it finds. Turning it off for a line now needs a written reason in review." },
  { when: "October", title: "The same mistake", text: "A new teammate, or an agent, forgets a `yield*` again. The linter refuses it at the edit, before anyone reads it." },
] as const

export default function LessonsTimeline({ html, diagnostic }: LessonsProps) {
  const [at, setAt] = useState(0)
  return (
    <div class="lessons">
      <ol class="lessons-line">
        {steps.map((s, i) => (
          <li key={s.title} class={`lessons-step ${i <= at ? "is-shown" : ""} ${i === at ? "is-current" : ""}`}>
            <button type="button" class="lessons-dot" aria-current={i === at ? "step" : undefined} aria-label={`${s.title}, ${s.when}`} onClick={() => setAt(i)}>
              {i + 1}
            </button>
            <span class="lessons-when">{s.when}</span>
            <span class="lessons-title">{s.title}</span>
            {i <= at && <span class="lessons-text" dangerouslySetInnerHTML={{ __html: inline(s.text) }} />}
          </li>
        ))}
      </ol>
      {at === steps.length - 1 && (
        <div class="lessons-code">
          <div class="code is-compiler-on">
            <div class="code-head">
              <span class="code-file">checkout.ts</span>
              <span class="code-status is-errors"><Icon name="cross" />lint: 1 problem</span>
            </div>
            <div class="code-body" dangerouslySetInnerHTML={{ __html: html }} />
          </div>
          <ol class="code-problems">
            <li>
              <span class="code-problem">
                <span class="code-problem-where">{diagnostic.line}:{diagnostic.col}</span>
                <span class="code-problem-code">{diagnostic.code}</span>
                <span class="code-problem-msg">{diagnostic.message.split("\n")[0]}</span>
              </span>
            </li>
          </ol>
        </div>
      )}
      <div class="code-controls">
        <button type="button" class="btn btn-primary" disabled={at >= steps.length - 1} onClick={() => setAt(at + 1)}>
          <Icon name="step" />
          Next
        </button>
        <button type="button" class="btn btn-quiet" disabled={at === 0} onClick={() => setAt(0)}>
          <Icon name="restart" />
          Restart
        </button>
        <span class="lessons-note">The incident is made up. The message is the linter's own.</span>
      </div>
    </div>
  )
}
