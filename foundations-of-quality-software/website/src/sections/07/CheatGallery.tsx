// Behaviours METR reported in frontier models, one card at a time. The front says what the model
// did, with the move sketched in TypeScript. The room talks about what a grader would have to check
// to refuse it, then may open our notes. There is no single right answer, so this is a "Talk about
// it" prompt, not a guess.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface Cheat {
  readonly id: string
  readonly label: string
  /** What METR reports, in plain words. */
  readonly reported: string
  /** Model and task, as METR names them. */
  readonly where: string
  readonly html: string
  /** Our notes: one thing a grader could check to refuse it. */
  readonly check: string
  /** Where the five graders above stand on this move. Absent for the cards no grader covers, which get a free-form prompt. */
  readonly ladder?: string
}

const LADDER_PROMPT = "Which of the five graders in “Five graders, from weak to strong” would refuse this move, and which would let it through? Talk it over with your neighbour."
const FREE_PROMPT = "None of the five graders above is built for this one. What would a grader have to check, or keep out of the agent's reach, to refuse it? Talk it over with your neighbour."

export default function CheatGallery({ cheats }: { cheats: ReadonlyArray<Cheat> }) {
  const [index, setIndex] = useState(0)
  const [turned, setTurned] = useState<ReadonlyArray<number>>([])
  const toggle = (i: number) => setTurned(turned.includes(i) ? turned.filter((t) => t !== i) : [...turned, i])
  const cheat = cheats[index]
  if (!cheat) return null
  const isTurned = turned.includes(index)
  return (
    <div class="cg">
      <ol class="cg-tabs" aria-label="Cheats">
        {cheats.map((c, i) => (
          <li key={c.id}>
            <button type="button" class="cg-tab" aria-current={i === index ? "step" : undefined} onClick={() => setIndex(i)}>
              <span class="cg-n">{i + 1}</span>
              {c.label}
              {turned.includes(i) && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ol>
      <div class="cg-card card">
        <div class="cg-front">
          <p class="eyebrow">Reported: {cheat.where}</p>
          <p class="cg-reported">{cheat.reported}</p>
          <div class="cg-code code">
            <div class="code-head"><span class="code-file">The same move, sketched in TypeScript</span></div>
            <div class="code-body" dangerouslySetInnerHTML={{ __html: cheat.html }} />
          </div>
        </div>
      </div>
      <div class="code-controls">
        <PredictButton
          key={index}
          mode="discuss"
          prompt={cheat.ladder !== undefined ? LADDER_PROMPT : FREE_PROMPT}
          label={isTurned ? "Hide our notes" : "Show our notes"}
          onReveal={() => toggle(index)}
        />
        {index < cheats.length - 1 ? (
          <button type="button" class="btn btn-primary" onClick={() => setIndex(index + 1)}>
            Next card <Icon name="arrow" />
          </button>
        ) : (
          isTurned && <p class="gl-done">Each check in our notes moves something out of the agent's reach: the answer, the clock, the comparison, the grader itself.</p>
        )}
      </div>
      {isTurned && (
        <div class="cg-back is-turned card" aria-live="polite">
          <p class="eyebrow">Our notes</p>
          {cheat.ladder !== undefined && <p class="cg-check"><strong>The five graders:</strong> {cheat.ladder}</p>}
          <p class="cg-check"><strong>One check that would refuse it:</strong> {cheat.check}</p>
        </div>
      )}
    </div>
  )
}
