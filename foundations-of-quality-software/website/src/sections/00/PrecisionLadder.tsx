// The same value typed five ways, each more precise. Seven invalid examples are checked against each
// version by tsc 7 at build time; the counter shows how many still compile.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]

export interface PrecisionStep {
  readonly label: string
  readonly typeHtml: string
  /** For each wrong program, the compiler's message, or null if it compiles. */
  readonly verdicts: ReadonlyArray<{ readonly code: string; readonly message: string } | null>
  /** Optional HTML shown under this step's result: the habit the step names. */
  readonly habitHtml?: string
}

export interface PrecisionLadderProps {
  steps: ReadonlyArray<PrecisionStep>
  /** The invalid examples, highlighted one per line. */
  programs: ReadonlyArray<string>
  /** Plain words for each wrong program. */
  meanings: ReadonlyArray<string>
}

export default function PrecisionLadder({ steps, programs, meanings }: PrecisionLadderProps) {
  const [index, setIndex] = useState(0)
  const [checked, setChecked] = useState<ReadonlyArray<number>>([])
  const step = steps[index]
  if (!step) return null
  const isChecked = checked.includes(index)
  const admitted = step.verdicts.filter((v) => v === null).length
  const stillIn = meanings.filter((_, i) => step.verdicts[i] === null)
  const refusedNow = meanings.filter((_, i) => step.verdicts[i] !== null)
  return (
    <div class="pl">
      <ol class="pl-steps" aria-label="Versions of the type">
        {steps.map((s, i) => (
          <li key={s.label}>
            <button type="button" class="pl-step" aria-current={i === index ? "step" : undefined} onClick={() => setIndex(i)}>
              <span class="pl-step-n">{i + 1}</span>
              <span>{s.label}</span>
              {checked.includes(i) && <span class="pl-step-count">{s.verdicts.filter((v) => v === null).length}</span>}
            </button>
          </li>
        ))}
      </ol>
      <div class="pl-main">
        <div class="pl-type code">
          <div class="code-head"><span class="code-file">The type</span></div>
          <div class="code-body" dangerouslySetInnerHTML={{ __html: step.typeHtml }} />
        </div>
        <div class="pl-counter">
          <span class="pl-big">{isChecked ? admitted : "?"}</span>
          <span class="pl-of">of {programs.length} invalid examples still compile</span>
        </div>
      </div>
      <ul class="pl-programs">
        {programs.map((html, i) => {
          const v = step.verdicts[i]
          const state = !isChecked ? "" : v === null ? "is-admitted" : "is-refused"
          return (
            <li key={i} class={`pl-program ${state}`}>
              <span class="pl-verdict" aria-label={!isChecked ? "not checked" : v === null ? "compiles" : "refused"}>
                {isChecked && <Icon name={v === null ? "check" : "cross"} />}
              </span>
              <span class="pl-code" dangerouslySetInnerHTML={{ __html: html }} />
              <span class="pl-meaning">{meanings[i]}</span>
              {isChecked && v && <span class="pl-msg"><code>{v.code}</code> {v.message}</span>}
            </li>
          )
        })}
      </ul>
      <div class="code-controls">
        {!isChecked ? (
          <PredictButton key={index} prompt={`How many of the ${words[programs.length] ?? programs.length} still compile against this type?`} label="Compile" onReveal={() => setChecked([...checked, index])} />
        ) : index < steps.length - 1 ? (
          <>
            <p class="pl-status reveal-answer">{admitted === programs.length ? `All ${programs.length} still compile: this type lets every one of the invalid examples through.` : `${admitted} of ${programs.length} still compile: ${stillIn.join("; ").toLowerCase()}. tsc now refuses ${refusedNow.join("; ").toLowerCase()}.`} A tick means tsc accepted an invalid example.</p>
            {steps[index]?.habitHtml && <div class="pl-habit" dangerouslySetInnerHTML={{ __html: steps[index]!.habitHtml! }} />}
            <button type="button" class="btn btn-primary" onClick={() => setIndex(index + 1)}>
              Next: a more precise type <Icon name="arrow" />
            </button>
          </>
        ) : (
          <p class="pl-done reveal-answer">None of the {words[programs.length] ?? programs.length} still compile: the compiler rejects every invalid example, including the reply from another queue, and the brands cost nothing at run time: every id is still a string.</p>
        )}
      </div>
    </div>
  )
}
