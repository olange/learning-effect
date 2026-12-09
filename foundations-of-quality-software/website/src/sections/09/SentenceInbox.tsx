// "Something went wrong." A phone sends one sentence to the agent's inbox. The second path, a
// report bundle, stays greyed out while the room talks about what an agent can do with the sentence.
// There is no measured result here, so the prompt is "Talk about it", not a guess.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export default function SentenceInbox({ sentence }: { sentence: string }) {
  const [shown, setShown] = useState(false)
  return (
    <div class="si">
      <div class="si-board">
        <div class="si-phone" aria-label="A phone">
          <span class="si-notch" aria-hidden="true" />
          <span class="si-screen">Loan desk</span>
          <span class="si-button">Something went wrong</span>
        </div>
        <div class="si-paths">
          <div class="si-path">
            <span class="si-arrow" aria-hidden="true" />
            <div class="si-inbox card">
              <p class="eyebrow">What the agent gets</p>
              <p class="si-sentence">“{sentence}”</p>
            </div>
          </div>
          <div class={`si-path ${shown ? "" : "is-dim"}`}>
            <span class="si-arrow" aria-hidden="true" />
            <div class="si-inbox card">
              <p class="eyebrow">Or, with a report</p>
              {shown ? (
                <>
              <p class="si-sentence">“{sentence}”</p>
              <ul class="si-bundle">
                <li><strong>version</strong> loan-desk 1.4.2</li>
                <li><strong>inputs</strong> clock, ids, settings</li>
                <li><strong>request log</strong> 24 requests, in order, with replies</li>
                <li><strong>snapshot</strong> the desk at 13:00</li>
              </ul>
                </>
              ) : (
                <p class="si-hidden">Hidden for now. Talk about the sentence first.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      <div class="code-controls">
        {!shown ? (
          <PredictButton mode="discuss" prompt="Talk it over with your neighbour: what could an agent do with that one sentence, and what would it need to know before it could reproduce the problem?" label="Show the other inbox and our notes" onReveal={() => setShown(true)} />
        ) : (
          <p class="si-note"><Icon name="chat" /> <span><span class="predict-notes-tag">Our notes</span> <strong>With the sentence alone, an agent can only guess, and it cannot reproduce the problem.</strong> The sentence does not say which book, which member, when it happened, or what else was going on at the desk. The report adds exactly those facts: the program version, the desk's state at 13:00, every request since then with its reply, and the external inputs. With them, an agent can replay the recorded activity and find the first request that got a wrong reply.</span></p>
        )}
      </div>
    </div>
  )
}
