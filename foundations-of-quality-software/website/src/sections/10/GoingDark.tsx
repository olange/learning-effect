// Two ways to answer the same three questions about the checkout incident: add a log, deploy,
// wait for it to happen again; or ask the spans that were already recorded. A scripted story,
// not a measurement.
import { useState } from "preact/hooks"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { Icon } from "../../components/Icon.tsx"

interface Step {
  readonly when: string
  readonly action: string
  readonly learned: string
  readonly deploy: boolean
}

const dark: ReadonlyArray<Step> = [
  { when: "Day 1", action: "Orders are down. The logs show some 500s with a TypeError.", learned: "Something crashes. Nothing says for which customers, or which way to pay.", deploy: false },
  { when: "Day 1", action: "Add a log line on every failed checkout, with its step and cart. Deploy.", learned: "", deploy: true },
  { when: "Day 2", action: "It happens again.", learned: "The payment step, since about 13:00, for carts of every size.", deploy: false },
  { when: "Day 2", action: "Add the payment method to that line. Deploy.", learned: "", deploy: true },
  { when: "Day 3", action: "It happens again.", learned: "Only gift cards.", deploy: false },
  { when: "Day 3", action: "Add the release version. Deploy.", learned: "", deploy: true },
  { when: "Day 4", action: "It happens again.", learned: "Only gift cards on release 2.4.1. Now you can fix it.", deploy: false },
]

const traced: ReadonlyArray<Step> = [
  { when: "Day 1", action: "Orders are down. Select the 500s and compare them with the rest.", learned: "Gift cards on release 2.4.1, at the payment step, since 13:00. Now you can fix it.", deploy: false },
]

function Timeline({ steps, upTo, label }: { steps: ReadonlyArray<Step>; upTo: number; label: string }) {
  const deploys = steps.slice(0, upTo).filter((s) => s.deploy).length
  return (
    <div class="gd-lane card">
      <div class="gd-lane-head">
        <h3>{label}</h3>
        <span class="gd-count">{upTo === 0 ? "not started" : `${deploys} ${deploys === 1 ? "deploy" : "deploys"} so far`}</span>
      </div>
      <ol class="gd-steps">
        {steps.slice(0, upTo).map((s, i) => (
          <li key={i} class={s.deploy ? "is-deploy" : s.learned ? "is-learn" : ""}>
            <span class="gd-when">{s.when}</span>
            <span class="gd-what">
              {s.deploy && <span class="gd-tag">deploy</span>}
              {s.action}
              {s.learned && <strong class="gd-learned">{s.learned}</strong>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export default function GoingDark() {
  const [step, setStep] = useState(0)
  const done = step >= dark.length
  return (
    <div class="gd">
      {step === 0 ? (
        <PredictButton prompt="The team without spans learns one new fact each time the failure recurs, and each new question needs a deploy. How many deploys before it can name all three facts?" label="Start day 1" onReveal={() => setStep(1)} />
      ) : (
        <div class="gd-controls">
          <button type="button" class="btn btn-primary" disabled={done} onClick={() => setStep(step + 1)}>
            <Icon name="step" /> Next step
          </button>
          <button type="button" class="btn" disabled={done} onClick={() => setStep(dark.length)}>Show all</button>
          <button type="button" class="btn btn-quiet" onClick={() => setStep(0)}>
            <Icon name="restart" /> Restart
          </button>
        </div>
      )}
      <div class="gd-lanes">
        <Timeline steps={dark} upTo={step} label="In the dark" />
        <Timeline steps={traced} upTo={step > 0 ? 1 : 0} label="With spans already recorded" />
      </div>
      {done && (
        <p class="gd-answer" aria-live="polite">
          Three deploys, one for each fact, and three more days of failures before the fix. With spans already recorded, no deploy: the first comparison names all three facts on day 1.
        </p>
      )}
    </div>
  )
}
