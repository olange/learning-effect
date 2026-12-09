// "Which check catches it?": defect classes against the ladder. Pick a defect, click the column of
// the check you think is cheapest for it (or say it aloud), then show the answer and compare its
// cost with the checks that only sometimes catch it. Rows run in a fixed order that is not the
// ladder's, so the answers do not walk down a diagonal.
import { useEffect, useState } from "preact/hooks"

/** Fired when every row of the table has been revealed; the ladder picture unlocks on it. */
export const TABLE_DONE = "closing-table-done"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { rungs } from "../../data/ladder.ts"
import { costs, matrixClasses as classes, type DefectClass, type RungCost } from "./costs.ts"

const owner = (cells: Readonly<Record<number, string>>) => Number(Object.entries(cells).find(([, c]) => c === "owns")?.[0] ?? 0)

function CostLine({ c, label }: { c: RungCost; label: string }) {
  if (c.rung === 0) {
    return (
      <li>
        <span class="pick-who">{label}</span>
        <span>Human review was not timed. The AI-review timings in the reference table below come from separate code-review experiments.</span>
      </li>
    )
  }
  return (
    <li>
      <span class="pick-who">{label}</span>
      {c.check ? (
        <span>
          <a href={c.check.href}>{c.check.text}</a>, {c.check.tokens} <span class="pick-what">({c.check.what}{c.where ? `; timed on ${c.where}` : ""})</span>
        </span>
      ) : (
        <span class="pick-what">{c.untimed}</span>
      )}
    </li>
  )
}

/** What the reader's guess turned out to be, in one sentence. */
function verdict(c: DefectClass, guess: number): string {
  const name = rungs[guess]!.label
  const cell = c.cells[guess]
  if (cell === "owns") return `Your guess, ${name}, is the answer.`
  if (cell === "sometimes") return `Your guess, ${name}, catches some cases of it, but it is not the check built for it.`
  return `Your guess, ${name}, does not catch this kind of defect.`
}

/** The ● cell's words. Reading is a person, not a check, so its row says so. */
const ownLabel = (rung: number) => (rung === 0 ? "Only a person reading can judge this" : `${rungs[rung]!.label} is the check built for it`)

export default function PickYourRungs() {
  const [picked, setPicked] = useState<string | null>(null)
  const [lit, setLit] = useState<ReadonlyArray<string>>([])
  const [guesses, setGuesses] = useState<Readonly<Record<string, number>>>({})
  const cls = classes.find((c) => c.id === picked)
  const isLit = (id: string) => lit.includes(id)
  const own = cls ? owner(cls.cells) : -1
  const shownOwner = cls && isLit(cls.id) ? own : -1
  const guess = cls ? guesses[cls.id] : undefined
  useEffect(() => {
    if (lit.length === classes.length) {
      // Also kept on the window, so a gate that hydrates after this still sees it.
      ;(window as unknown as Record<string, boolean>)[TABLE_DONE] = true
      window.dispatchEvent(new Event(TABLE_DONE))
    }
  }, [lit])

  return (
    <div class="pick">
      <div class="pick-scroll" role="region" aria-label="Defect classes against techniques" tabindex={0}>
        <table class="pick-table">
          <thead>
            <tr>
              <th scope="col" class="pick-corner">Defect</th>
              {rungs.map((r, i) => (
                <th key={r.label} scope="col" class={i === shownOwner ? "is-lit" : ""}><span>{r.label}</span></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {classes.flatMap((c) => {
              const o = owner(c.cells)
              const done = isLit(c.id)
              const asking = c.id === picked && !done
              const g = guesses[c.id]
              const row = (
                <tr key={c.id} class={c.id === picked ? "is-picked" : ""}>
                  <th scope="row">
                    <button type="button" class="pick-row" aria-pressed={c.id === picked} onClick={() => setPicked(c.id)}>
                      {c.example}
                    </button>
                  </th>
                  {rungs.map((r, i) => {
                    const cell = c.cells[i]
                    return (
                      <td key={r.label} class={`${done && i === o ? "is-lit" : ""} ${i === shownOwner ? "is-col" : ""} ${g === i ? "is-guess" : ""}`}>
                        {asking ? (
                          <button type="button" class="pick-cell" aria-pressed={g === i} aria-label={`Guess ${r.label}`} title={`Guess ${r.label}`} onClick={() => setGuesses({ ...guesses, [c.id]: i })}>
                            {g === i ? "?" : ""}
                          </button>
                        ) : (
                          <>
                            {done && cell === "sometimes" && <span class="pick-some" title="Also catches some cases">○<span class="visually-hidden">{r.label} also catches some cases</span></span>}
                            {done && cell === "owns" && <span class="pick-own" title={ownLabel(i)}>●<span class="visually-hidden">{ownLabel(i)}</span></span>}
                            {done && g === i && cell === undefined && <span class="pick-wrong" title="Your guess">×<span class="visually-hidden">Your guess, {r.label}</span></span>}
                          </>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
              if (!asking) return [row]
              return [
                row,
                <tr key={`${c.id}-ask`} class="pick-ask">
                  <td colSpan={rungs.length + 1}>
                    <PredictButton
                      key={c.id}
                      prompt={g === undefined ? "Which check is built for this kind of defect? Decide which kind it is, then click that check's column, or say it aloud." : `Your guess: ${rungs[g]!.label}.`}
                      label="Show it"
                      onReveal={() => setLit([...lit, c.id])}
                    />
                  </td>
                </tr>,
              ]
            })}
          </tbody>
        </table>
      </div>
      <p class="pick-key"><span>● the check built for it, or a person where no check can judge</span><span>○ also catches some cases</span><span>× a guess that does not catch it</span><span class="pick-swipe">Scroll the table sideways for every rung.</span></p>

      <div class="pick-panel card" aria-live="polite">
        {!cls ? (
          <p class="pick-empty">Pick a defect in the table.</p>
        ) : !isLit(cls.id) ? (
          <p class="pick-empty">Guess in the row under “{cls.example}”, then press Show it.</p>
        ) : (
          <>
            <p class="pick-class">{cls.example}</p>
            <p class="pick-note">The kind of defect: {cls.name.charAt(0).toLowerCase() + cls.name.slice(1)}.</p>
            <p class="pick-answer"><span class="pick-own" aria-hidden="true">●</span> {own === 0 ? "A person reading" : rungs[own]!.label}</p>
            {guess !== undefined && <p class="pick-verdict">{verdict(cls, guess)}</p>}
            {cls.note && <p class="pick-note">{cls.note}</p>}
            <ul class="pick-costs">
              <CostLine c={costs[own]!} label={rungs[own]!.label} />
              {Object.entries(cls.cells)
                .filter(([, v]) => v === "sometimes")
                .map(([k]) => Number(k))
                .sort((a, b) => b - a)
                .map((k) => <CostLine key={k} c={costs[k]!} label={`${rungs[k]!.label}, some cases`} />)}
            </ul>
          </>
        )}
        <p class="pick-count">{lit.length} of {classes.length} shown</p>
      </div>
    </div>
  )
}
