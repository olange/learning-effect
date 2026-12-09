// Two ways to put a question to the room before something is shown.
//
// mode "guess" (the default): the room commits to an answer, then the reveal unlocks. Use it
// only when the reveal is hard data or a result: a number, an output, a verdict, a measurement,
// which items pass. The action stays locked until someone presses "Everyone has guessed".
//
// mode "discuss": a prompt to start a conversation. It is labelled "Talk about it", has no lock
// and no "Everyone has guessed" step, and may offer our notes behind an optional button. The
// notes are a contribution to the discussion, never an answer, so never label them as one.
//
// PredictButton is the control for use inside other islands. PredictReveal wraps any content from
// an Astro page and keeps it hidden until it is revealed (guess) or until the notes are opened
// (discuss).
import type { ComponentChildren } from "preact"
import { useState } from "preact/hooks"
import { Icon } from "./Icon.tsx"

export type PredictMode = "guess" | "discuss"

export interface PredictButtonProps {
  /** The question for the room. One or two sentences. */
  prompt: string
  /**
   * The action. In guess mode, the reveal, such as "Run the compiler" (required in practice).
   * In discuss mode, the notes button; defaults to "Show our notes".
   */
  label?: string
  /** Called when the action is pressed. In discuss mode, leave it out for a prompt with no notes. */
  onReveal?: () => void
  /** Disable the action once it has been used (guess mode). */
  done?: boolean
  /** "guess" (default) or "discuss". See the top of this file for when to use which. */
  mode?: PredictMode
}

function DiscussPrompt({ prompt, label = "Show our notes", onReveal, done = false }: PredictButtonProps) {
  return (
    <div class="predict predict-discuss">
      <div class="predict-ask">
        <span class="predict-tag"><Icon name="chat" />Talk about it</span>
        <p class="predict-prompt">{prompt}</p>
      </div>
      {onReveal && (
        <span class="predict-go">
          <button type="button" class="btn predict-notes" onClick={onReveal} disabled={done}>
            {label}
          </button>
        </span>
      )}
    </div>
  )
}

export function PredictButton(props: PredictButtonProps) {
  const { prompt, label = "Show", onReveal, done = false, mode = "guess" } = props
  const [ready, setReady] = useState(false)
  if (mode === "discuss") return <DiscussPrompt {...props} />
  return (
    <div class={`predict ${ready ? "is-ready" : "is-locked"}`}>
      <div class="predict-ask">
        <span class="predict-tag">{ready ? <Icon name="check" /> : null}{ready ? "Guesses in" : "Guess first"}</span>
        <p class="predict-prompt">{prompt}</p>
        {!ready && (
          <button type="button" class="btn" onClick={() => setReady(true)}>
            Everyone has guessed
          </button>
        )}
      </div>
      <span class="predict-go">
        <button type="button" class="btn btn-primary predict-action" disabled={!ready || done} onClick={onReveal}>
          {!ready && <Icon name="lock" />}
          {label}
        </button>
        <span class="predict-hint" aria-live="polite">{ready ? (done ? "" : "Unlocked") : "Locked until you guess"}</span>
      </span>
    </div>
  )
}

export interface PredictRevealProps {
  prompt: string
  /**
   * The button's label. Guess mode: the reveal, default "Show". Discuss mode: the notes button,
   * default "Show our notes". Never call notes an answer.
   */
  label?: string
  /** "guess" (default) or "discuss". */
  mode?: PredictMode
  /** Guess mode: the result. Discuss mode: our notes, optional; with none, no button shows. */
  children?: ComponentChildren
}

export default function PredictReveal({ prompt, label, mode = "guess", children }: PredictRevealProps) {
  const [shown, setShown] = useState(false)
  if (mode === "discuss") {
    const hasNotes = children !== undefined && children !== null && !(Array.isArray(children) && children.length === 0)
    return (
      <div class="predict-reveal">
        <DiscussPrompt
          prompt={prompt}
          label={shown ? "Hide our notes" : (label ?? "Show our notes")}
          {...(hasNotes ? { onReveal: () => setShown(!shown) } : {})}
        />
        {hasNotes && (
          <div class="predict-content predict-notes-body" hidden={!shown}>
            <p class="predict-notes-tag">Our notes</p>
            {children}
          </div>
        )}
      </div>
    )
  }
  return (
    <div class="predict-reveal">
      {!shown && <PredictButton prompt={prompt} label={label ?? "Show"} onReveal={() => setShown(true)} />}
      <div class="predict-content" hidden={!shown}>
        {children}
      </div>
    </div>
  )
}
