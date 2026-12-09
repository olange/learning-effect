// Where the idea comes from, in three steps, the first two on canRenew: the competent programmer
// hypothesis (a plausible slip is one symbol off), the coupling effect (suite B kills two single
// mutants and their combination, captured from Node), and the limit Just et al. measured. The last step asks for a guess before it shows the
// share of real faults no mutant stands in for. The figures are passed in from trials.ts.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface PremiseProps {
  /** Just et al.: real faults studied, and the shares coupled, needing a new operator, and not coupled. */
  faults: number
  mutants: number
  coupledPct: number
  newOperatorPct: number
  uncoupledPct: number
  sourceHref: string
  sourceLabel: string
  /** The two single mutants of canRenew and their combination, highlighted (snippet 04/coupling). */
  versionsHtml: string
  /** That snippet's output, captured from Node: which of suite B's tests fail on each version. */
  couplingLines: ReadonlyArray<string>
}

const STEPS = ["Small changes", "Combined faults", "Limits of mutation testing"] as const

export default function Premise({ faults, mutants, coupledPct, newOperatorPct, uncoupledPct, sourceHref, sourceLabel, versionsHtml, couplingLines }: PremiseProps) {
  const [step, setStep] = useState(0)
  const [shown, setShown] = useState(false)
  return (
    <div class="pm">
      <ol class="pm-steps" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" class="cg-tab" aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}>
              <span class="cg-n">{i + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>
      <div class="pm-body card">
        {step === 0 && (
          <div class="pm-limit">
            <p class="pm-name">The competent programmer hypothesis</p>
            <p>This hypothesis treats a programmer's implementation as close to a correct one: the bugs people actually write are usually one symbol off. On <code>canRenew</code>, a plausible slip is writing the renewal limit as</p>
            <p><code>if (loan.renewals &gt; 2) return false</code> instead of <code>if (loan.renewals &gt;= 2) return false</code></p>
            <p>which lets a third renewal through. That is exactly the kind of change a mutation operator makes: StrykerJS's EqualityOperator turns <code>&gt;=</code> into <code>&gt;</code>. So a suite that notices the mutant also notices the slip.</p>
          </div>
        )}
        {step === 1 && (
          <div class="pm-limit">
            <p class="pm-name">The coupling effect, a hypothesis</p>
            <p>The coupling hypothesis proposes that tests detecting simple faults will often also detect combinations of those faults. Here are two single mutants of <code>canRenew</code> and a larger bug made of both, run against suite B, the suite that kills every single mutant:</p>
            <div class="code"><div class="code-body" dangerouslySetInnerHTML={{ __html: versionsHtml }} /></div>
            <pre class="pm-out" aria-label="Output, captured from Node when the site was built">{couplingLines.join("\n")}</pre>
            <p>The tests that catch each small change also catch the two together. This is why testing small mutations is worth doing, but it is a tendency, not a guarantee: the next step measures how often it fails on real bugs.</p>
          </div>
        )}
        {step === 2 && (
          <div class="pm-limit">
            <p>
              Just and colleagues took {faults} real faults from five open-source Java projects, and {mutants.toLocaleString("en-US")} mutants. Their first finding supports the method: suites that kill more mutants catch more real faults, and this holds independently of coverage. Then they looked at where it stops. For each fault, they asked whether the test that reveals it also kills a mutant the other tests miss. If it does, the fault is <strong>coupled</strong> to that mutant: a suite that kills the mutant would also catch the fault.
            </p>
            <p>
              They sorted the faults three ways. Some were coupled to the usual mutants: the kinds the mutation tools of the time already made, such as a changed operator or a removed statement. Some were coupled only to a new or stronger kind of mutant: a faulty change that none of the existing operators produced. The rest were coupled to no mutant at all.
            </p>
            {!shown ? (
              <PredictButton prompt={`What share of the ${faults} real faults was coupled to no mutant at all?`} label="Show the split" onReveal={() => setShown(true)} />
            ) : (
              <div class="pm-split" aria-live="polite">
                <p>
                  <strong>{uncoupledPct}%: about {Math.round((faults * uncoupledPct) / 100)} of the {faults} real faults were coupled to no mutant</strong>, so a suite that killed every mutant could still miss them. Another {newOperatorPct}% were coupled only to a new or stronger kind of mutant, and {coupledPct}% to the usual mutants.
                </p>
                <div class="pm-bar" role="img" aria-label={`${coupledPct}% coupled to mutants, ${newOperatorPct}% would need a new kind of mutant, ${uncoupledPct}% coupled to none`}>
                  <span class="pm-seg pm-seg-a" style={{ width: `${coupledPct}%` }}>{coupledPct}%</span>
                  <span class="pm-seg pm-seg-b" style={{ width: `${newOperatorPct}%` }}>{newOperatorPct}%</span>
                  <span class="pm-seg pm-seg-c" style={{ width: `${uncoupledPct}%` }}>{uncoupledPct}%</span>
                </div>
                <ul class="pm-key">
                  <li><i class="pm-seg-a" /> coupled to the usual mutants</li>
                  <li><i class="pm-seg-b" /> would need a new or stronger kind of mutant</li>
                  <li><i class="pm-seg-c" /> coupled to no mutant</li>
                </ul>
                <p class="pm-src">
                  Cited, not measured here: <a href={sourceHref}>{sourceLabel}</a>
                </p>
              </div>
            )}
          </div>
        )}
      </div>
      <div class="code-controls">
        {step < STEPS.length - 1 ? (
          <button type="button" class="btn btn-primary" onClick={() => setStep(step + 1)}>
            Next step <Icon name="arrow" />
          </button>
        ) : null}
      </div>
    </div>
  )
}
