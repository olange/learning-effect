// A history of operations on a bank account, one row per client, each operation a bar from call
// to reply. Drag a point inside each bar to say when it took effect; the model column replays the
// operations in that order. "Check every order" runs the brute-force checker shown on the page.
// The drawing follows Porcupine and Jepsen's Knossos.
import { useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { explains, permutations, respectsRealTime, type Model, type Op } from "../../snippets/08/linearizable.ts"

type Input = { readonly kind: "deposit"; readonly amount: number } | { readonly kind: "balance" }
type Output = "ok" | number
type AccountOp = Op<Input, Output>

const account: Model<number, Input, Output> = {
  init: 0,
  step: (balance, input) => (input.kind === "deposit" ? { state: balance + input.amount, output: "ok" } : { state: balance, output: balance }),
}

export interface History {
  readonly id: string
  readonly label: string
  readonly ops: ReadonlyArray<AccountOp>
}

export const histories: ReadonlyArray<History> = [
  {
    id: "reads",
    label: "Reads during a deposit",
    ops: [
      { client: "A", input: { kind: "deposit", amount: 10 }, output: "ok", call: 1, ret: 7 },
      { client: "B", input: { kind: "balance" }, output: 0, call: 2, ret: 5 },
      { client: "C", input: { kind: "balance" }, output: 10, call: 6, ret: 9.5 },
    ],
  },
  {
    id: "deposits",
    label: "Two deposits, then a read",
    ops: [
      { client: "A", input: { kind: "deposit", amount: 10 }, output: "ok", call: 1, ret: 5 },
      { client: "B", input: { kind: "deposit", amount: 20 }, output: "ok", call: 2, ret: 6 },
      { client: "C", input: { kind: "balance" }, output: 20, call: 7, ret: 9 },
    ],
  },
]

const SPAN = 10
const pct = (t: number) => `${(t / SPAN) * 100}%`
const opText = (op: AccountOp) => (op.input.kind === "deposit" ? `deposit ${op.input.amount}` : "balance")
const replyText = (o: Output) => (o === "ok" ? "ok" : String(o))
const startPoints = (h: History) => h.ops.map((op) => op.call + 0.3)

function Row({ op, point, onMove, locked }: { op: AccountOp; point: number; onMove: (t: number) => void; locked: boolean }) {
  const track = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const dot = useRef<HTMLSpanElement>(null)
  const clamp = (t: number) => Math.max(op.call, Math.min(op.ret, Math.round(t * 10) / 10))
  const fromPointer = (e: PointerEvent) => {
    const box = track.current?.getBoundingClientRect()
    if (box) onMove(clamp(((e.clientX - box.left) / box.width) * SPAN))
  }
  return (
    <>
      <span class="lz-client">Client {op.client}</span>
      <div
        ref={track}
        class="lz-track"
        onPointerDown={(e) => {
          e.preventDefault()
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          fromPointer(e)
          dot.current?.focus()
        }}
        onPointerMove={(e) => dragging.current && fromPointer(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <span class="lz-bar" style={{ left: pct(op.call), width: pct(op.ret - op.call) }}>
          <span class="lz-bar-text">
            {opText(op)} <span class="lz-arrow">→</span> {replyText(op.output)}
          </span>
        </span>
        <span
          ref={dot}
          tabIndex={0}
          role="slider"
          class="lz-point"
          style={{ left: pct(point) }}
          aria-label={`When ${opText(op)} by client ${op.client} takes effect`}
          aria-valuemin={op.call}
          aria-valuemax={op.ret}
          aria-valuenow={point}
          aria-disabled={locked ? "true" : undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") onMove(clamp(point - 0.2))
            else if (e.key === "ArrowRight" || e.key === "ArrowUp") onMove(clamp(point + 0.2))
            else return
            e.preventDefault()
            e.stopPropagation()
          }}
        />
      </div>
    </>
  )
}

export default function Linearizability() {
  const [which, setWhich] = useState(0)
  const history = histories[which] ?? histories[0]
  const [points, setPoints] = useState<ReadonlyArray<number>>(() => startPoints(histories[0] ?? { id: "", label: "", ops: [] }))
  const [checked, setChecked] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  if (!history) return null

  const choose = (i: number) => {
    const h = histories[i]
    if (!h) return
    setWhich(i)
    setPoints(startPoints(h))
    setChecked(false)
    setUnlocked(false)
  }

  // The order the points give, and the model's replies in that order.
  const order = history.ops.map((op, i) => ({ op, at: points[i] ?? op.call })).sort((a, b) => a.at - b.at)
  let balance = account.init
  let firstMiss = -1
  const replay = order.map(({ op }, i) => {
    const next = account.step(balance, op.input)
    balance = next.state
    const ok = next.output === op.output
    if (!ok && firstMiss < 0) firstMiss = i
    return { op, model: next.output, ok }
  })
  const works = firstMiss < 0

  const all = permutations(history.ops).map((perm) => {
    const timely = respectsRealTime(perm)
    return { perm, timely, ok: timely && explains(perm, account) }
  })
  const timely = all.filter((o) => o.timely).length
  const good = all.filter((o) => o.ok).length

  return (
    <div class={`lz ${unlocked ? "" : "lz-locked"}`}>
      <div class="lz-pick" role="group" aria-label="Which history">
        {histories.map((h, i) => (
          <button key={h.id} type="button" class="btn" aria-pressed={i === which} onClick={() => choose(i)}>
            {i + 1}. {h.label}
          </button>
        ))}
      </div>

      <div class="lz-grid">
        <div class="lz-history card">
          <div class="lz-rows">
            {history.ops.map((op, i) => (
              <Row key={`${history.id}-${op.client}`} op={op} point={points[i] ?? op.call} locked={!unlocked} onMove={(t) => unlocked && setPoints((p) => p.map((x, j) => (j === i ? t : x)))} />
            ))}
            <span class="lz-client lz-time-label">time</span>
            <div class="lz-axis" aria-hidden="true">
              {[0, 2, 4, 6, 8, 10].map((t) => (
                <span key={t} style={{ left: pct(t) }}>{t}</span>
              ))}
            </div>
          </div>
          <ul class="lz-times">
            {history.ops.map((op) => <li key={op.client}>Client {op.client}: {opText(op)}, called at {op.call}, replied {replyText(op.output)} at {op.ret}</li>)}
          </ul>
          <p class="lz-hint">Each dot is the moment that operation takes effect. It can sit anywhere inside its bar.</p>
          <p class="lz-guide" aria-live="polite">
            {!unlocked
              ? "The dots unlock once everyone has guessed."
              : which === 0
                ? "Drag a dot, or focus it and use the arrow keys. B's dot cannot move before 2, so try moving A's."
                : "Try to make every reply match. Then check every order."}
          </p>
        </div>

        <div class="lz-model card" aria-live="polite">
          <p class="eyebrow">One at a time, in dot order</p>
          <p class="lz-key">model: what a single account would reply if the operations ran one at a time in dot order. server: the reply that was recorded.</p>
          <ol>
            {replay.map((r, i) => (
              <li key={r.op.client} class={r.ok ? "is-ok" : "is-bad"}>
                <span class="lz-n">{i + 1}</span>
                <span class="lz-op">{r.op.client}: {opText(r.op)}</span>
                <span class="lz-said">
                  model {replyText(r.model)}, server {replyText(r.op.output)}
                </span>
                <Icon name={r.ok ? "check" : "cross"} />
              </li>
            ))}
          </ol>
          <p class={`lz-verdict ${works ? "is-ok" : "is-bad"}`}>
            {works ? "This order explains every reply." : `Reply ${firstMiss + 1} does not match. Move the dots.`}
          </p>
        </div>
      </div>

      <div class="code-controls">
        {!unlocked ? (
          <PredictButton key={`guess-${history.id}`} prompt="Is there any order at all that explains every reply?" label="Unlock the dots" onReveal={() => setUnlocked(true)} />
        ) : !checked ? (
          <button type="button" class="btn btn-primary" onClick={() => setChecked(true)}>Check every order</button>
        ) : (
          <div class="lz-all">
            <p>
              <strong>{all.length}</strong> orders. <strong>{timely}</strong> respect real time. <strong>{good}</strong> {good === 1 ? "explains" : "explain"} every reply, so this history is{" "}
              <strong>{good > 0 ? "linearizable" : "not linearizable"}</strong>.
            </p>
            <ul class="lz-orders">
              {all.map(({ perm, timely: t, ok }) => (
                <li key={perm.map((o) => o.client).join("")} class={ok ? "is-ok" : t ? "is-bad" : "is-off"}>
                  <code>{perm.map((o) => o.client).join(" → ")}</code>
                  <span>{ok ? "explains every reply" : t ? "a reply does not match" : "breaks real time"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
