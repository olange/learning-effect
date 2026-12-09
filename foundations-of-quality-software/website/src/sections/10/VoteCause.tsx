// Record which of the three causes the room voted for, so "Ask the traces" can show it again.
// Kept in this browser only, as a convenience.
import { useEffect, useState } from "preact/hooks"

export const VOTE_KEY = "workshop-10-cause-vote"
export const causeNames = ["A bank declines more cards", "The 13:00 release breaks one way to pay", "A popular item sells out"] as const

export function readVote(): number | null {
  try {
    const v = Number(localStorage.getItem(VOTE_KEY))
    return v >= 1 && v <= causeNames.length ? v : null
  } catch {
    return null
  }
}

export default function VoteCause() {
  const [vote, setVote] = useState<number | null>(null)
  useEffect(() => setVote(readVote()), [])
  const choose = (n: number) => {
    setVote(n)
    try {
      localStorage.setItem(VOTE_KEY, String(n))
      window.dispatchEvent(new Event("workshop-10-vote"))
    } catch {}
  }
  return (
    <div class="vote-cause" role="group" aria-label="The room's vote">
      <span class="vote-cause-label">The room's vote</span>
      {causeNames.map((name, i) => (
        <button key={name} type="button" class="btn" aria-pressed={vote === i + 1} onClick={() => choose(i + 1)} title={name}>
          {i + 1}
        </button>
      ))}
      <span class="vote-cause-note">{vote ? `Saved: ${vote}. The answer comes after “Ask the traces”.` : "Pick one. It is saved in this browser."}</span>
    </div>
  )
}

/** After the answer is revealed: the room's saved vote beside the right answer. */
export function VoteAnswer({ answer }: { answer: number }) {
  const [vote, setVote] = useState<number | null>(null)
  useEffect(() => {
    const update = () => setVote(readVote())
    update()
    window.addEventListener("workshop-10-vote", update)
    return () => window.removeEventListener("workshop-10-vote", update)
  }, [])
  if (vote === null) return <p class="vote-answer">No room vote was saved in this browser. The answer is {answer}.</p>
  return (
    <p class="vote-answer">
      The room voted for {vote}, {causeNames[vote - 1]?.toLowerCase()}. {vote === answer ? "That was right." : `The answer is ${answer}.`}
    </p>
  )
}
