// From examples to a law, on chunk, in three steps: chunk's three examples rewritten as instances of
// one rule, the rule with variables, then "for all lists and group sizes", run by Effect's checker.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"

export interface LawsProps {
  examplesHtml: string
  lawHtml: string
  propertyHtml: string
  /** What the property printed when the site was built. */
  runOutput: string
}

const STEPS = [
  { title: "Three examples", text: "chunk's three examples, each rewritten to say the same thing about one list: joined back together, the groups are the input. Together they say nothing about a fourth list." },
  { title: "One law", text: "Name the list and the group size instead of writing them out. The three examples are now instances of one rule, and [0] with groups of 2 is just another instance." },
  { title: "For all", text: "Read it as: for all lists xs and group sizes n, the groups joined back are xs. A generator picks xs and n, a thousand times. This is chunk with its last group kept, so the rule holds." },
] as const

const BIG = ["chunk([1, 2, 3, 4], 2).flat() = [1, 2, 3, 4]", "chunk(xs, n).flat() = xs", "∀ xs, n. chunk(xs, n).flat() = xs"] as const

export default function Laws({ examplesHtml, lawHtml, propertyHtml, runOutput }: LawsProps) {
  const [step, setStep] = useState(0)
  const html = [examplesHtml, lawHtml, propertyHtml][step] ?? examplesHtml
  const current = STEPS[step] ?? STEPS[0]
  return (
    <div class="laws">
      <ol class="laws-steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button type="button" class="laws-step" aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}>
              <span class="laws-n">{i + 1}</span>
              {s.title}
            </button>
          </li>
        ))}
      </ol>
      <div class="laws-main">
        <div class="code laws-code">
          <div class="code-body" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        <div class="laws-side">
          <p class="laws-big">{BIG[step]}</p>
          <p class="laws-text">{current.text}</p>
          {step === 2 && <p class="laws-text">When the site was built, Effect's checker printed: <code>{runOutput}</code>.</p>}
          {step < STEPS.length - 1 && (
            <button type="button" class="btn btn-primary" onClick={() => setStep(step + 1)}>
              Next <Icon name="arrow" />
            </button>
          )}
        </div>
      </div>
      {step >= 1 && <p class="laws-margin">
        A law like this, where an operation and its undoing bring you back to the input, is one of the patterns below: "There and back again". The upside-down A, ∀, is the quantifier "for all".
      </p>}
    </div>
  )
}
