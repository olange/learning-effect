// A recorded afternoon at a library's loan desk: requests on the left, replies on the right, and
// the desk's state at the cursor. "Find the first bad reply" replays the requests through the
// rules (a pure model) and stops at the first reply that differs from the one recorded.
import { useEffect, useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { desk } from "../../snippets/09/library.ts"
import { deployed, play, replyText, requestList, requestText, sameReply, tape } from "./afternoon.ts"
import type { Desk } from "../../snippets/09/library.ts"

const BOOKS = ["Dune", "Emma", "Kindred"] as const
const where = (state: Desk, b: string) => {
  const s = state[b]
  return !s ? "on the shelf" : s.lentTo ? `lent to ${s.lentTo}` : s.heldFor ? `held for ${s.heldFor}` : "on the shelf"
}
const line = (state: Desk, b: string) => `${b}: ${where(state, b)}; in line: ${state[b]?.queue.length ? state[b]?.queue.join(", ") : "nobody"}`

/** A log line against a replay of the same request. The log can only show what was replied; the
 *  replay reruns requests 1 to n from the snapshot, through the deployed desk and then through the
 *  rules, so it shows the state that explains the reply and what the fixed desk would have said. */
function LogVsReplay({ n }: { n: number }) {
  const [replayed, setReplayed] = useState<"none" | "deployed" | "fixed">("none")
  const entry = tape[n]
  if (!entry) return null
  const upTo = requestList.slice(0, n + 1)
  const run = replayed === "fixed" ? play(desk, upTo) : play(deployed, upTo)
  const before = run[n - 1]?.state ?? {}
  const result = run[n]
  return (
    <div class="tp-lvr card">
      <p class="eyebrow">A log line against a replay of request {n + 1}</p>
      <div class="tp-lvr-grid">
        <div>
          <p class="tp-k">Log line</p>
          <p><code>{entry.at} {requestText(entry.request)} → {replyText(entry.reply)}</code></p>
          <p class="tp-why">That is all a log keeps: what was asked and what was replied. It shows the wrong reply, but not why the desk gave it.</p>
        </div>
        <div>
          <p class="tp-k">Replay</p>
          <div class="code-controls">
            <button type="button" class="btn" aria-pressed={replayed === "deployed"} onClick={() => setReplayed("deployed")}>Replay 1–{n + 1} on the desk as deployed</button>
            <button type="button" class="btn" aria-pressed={replayed === "fixed"} onClick={() => setReplayed("fixed")}>Replay 1–{n + 1} on the fixed desk</button>
          </div>
          {replayed !== "none" && result && (
            <div aria-live="polite">
              <p class="tp-why">Reran {n + 1} requests from the snapshot. Just before request {n + 1}, the desk was:</p>
              <ul class="tp-lvr-state">
                {BOOKS.map((b) => <li key={b}>{line(before, b)}</li>)}
              </ul>
              <p><strong>Request {n + 1} replied: {replyText(result.reply)}.</strong> {replayed === "deployed"
                ? (sameReply(result.reply, entry.reply) ? "The same as the recording: the replay reproduces the failure, with the state that explains it." : "Different from the recording.")
                : "On the fixed desk the same requests give the reply the rules ask for, so the recording now doubles as a regression test."}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const recorded = play(deployed)
const rules = play(desk)
const firstBad = tape.findIndex((entry, i) => {
  const expected = rules[i]?.reply
  return expected !== undefined && !sameReply(entry.reply, expected)
})

export default function Tape() {
  const [cursor, setCursor] = useState(0)
  const [found, setFound] = useState(false)
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const box = list.current
    const row = box?.children[cursor] as HTMLElement | undefined
    if (!box || !row) return
    const top = row.offsetTop
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 2
  }, [cursor])

  const entry = tape[cursor]
  const state = recorded[cursor]?.state ?? {}
  const bad = found ? tape[firstBad] : undefined
  const expected = found ? rules[firstBad]?.reply : undefined
  // Who reserved the book that came back, and when: the context for the bad reply.
  const book = bad?.request.book
  const reservations = found && book
    ? tape.slice(0, firstBad).flatMap((e, i) => (e.request._tag === "Reserve" && e.request.book === book ? [{ i, who: e.request.who, at: e.at }] : []))
    : []

  return (
    <div class="tp">
      <p class="tp-snap"><span class="tp-k">Snapshot</span> The desk at 13:00, every book on the shelf and nobody in line. A replay starts here and reads only the requests after it.</p>
      <div class="tp-grid">
        <div class="tp-log card">
          <div class="tp-head" aria-hidden="true">
            <span>#</span><span>time</span><span>request</span><span>reply</span>
          </div>
          <ol ref={list} class="tp-rows">
            {tape.map((e, i) => {
              const cls = [
                i === cursor ? "is-cursor" : "",
                found && i === firstBad ? "is-bad" : "",
                reservations.some((r) => r.i === i) ? "is-context" : "",
                i > cursor ? "is-later" : "",
              ].join(" ")
              return (
                <li key={i} class={cls}>
                  <button type="button" onClick={() => setCursor(i)} aria-current={i === cursor ? "true" : undefined}>
                    <span class="tp-n">{i + 1}</span>
                    <span class="tp-at">{e.at}</span>
                    <span class="tp-req">{requestText(e.request)}</span>
                    <span class="tp-rep">{replyText(e.reply)}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>

        <div class="tp-side">
          <div class="tp-state card" aria-live="polite">
            <p class="eyebrow">The desk after request {cursor + 1}, at {entry?.at}</p>
            <table>
              <thead><tr><th scope="col">Book</th><th scope="col">With</th><th scope="col">In line</th></tr></thead>
              <tbody>
                {["Dune", "Emma", "Kindred"].map((b) => {
                  const s = state[b]
                  const where = !s ? "on the shelf" : s.lentTo ? `lent to ${s.lentTo}` : s.heldFor ? `held for ${s.heldFor}` : "on the shelf"
                  return (
                    <tr key={b}>
                      <th scope="row">{b}</th>
                      <td>{where}</td>
                      <td>{s && s.queue.length > 0 ? s.queue.join(", ") : "nobody"}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {bad && expected && (
            <div class="tp-found card">
              <p class="tp-found-head"><span class="stamp stamp-bad"><Icon name="cross" />Request {firstBad + 1}</span> {bad.at}, {requestText(bad.request)}</p>
              <p><span class="tp-k">Recorded</span> {replyText(bad.reply)}</p>
              <p><span class="tp-k">The rules</span> {replyText(expected)}</p>
              <p class="tp-why">
                {reservations.map((r) => `${r.who} reserved it at ${r.at}`).join(", then ")}. A returned book goes to the first in line.
              </p>
            </div>
          )}
        </div>
      </div>

      {found && <LogVsReplay n={firstBad} />}

      <label class="slider">
        <span class="slider-label">Cursor</span>
        <input type="range" min={0} max={tape.length - 1} value={cursor} onInput={(e) => setCursor(Number(e.currentTarget.value))} />
        <output class="slider-value">{cursor + 1} of {tape.length}</output>
      </label>

      <div class="code-controls">
        {!found ? (
          <PredictButton prompt="Inspect the recorded requests. Which is the first reply that violates a rule?" label="Find the first bad reply" onReveal={() => { setFound(true); setCursor(firstBad) }} />
        ) : (
          <button type="button" class="btn btn-quiet" onClick={() => { setFound(false); setCursor(0) }}>
            <Icon name="restart" />
            Start over
          </button>
        )}
      </div>
    </div>
  )
}
