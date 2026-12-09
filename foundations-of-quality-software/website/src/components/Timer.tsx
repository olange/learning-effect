// A countdown the instructor can start on an exercise screen. Big digits, readable from the back.
import { useEffect, useState } from "preact/hooks"
import { Icon } from "./Icon.tsx"

export interface TimerProps {
  minutes: number
}

const format = (seconds: number) => {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

export default function Timer({ minutes }: TimerProps) {
  const [length, setLength] = useState(minutes * 60)
  const [left, setLeft] = useState(minutes * 60)
  const [endAt, setEndAt] = useState<number | null>(null)

  useEffect(() => {
    if (endAt === null) return
    const tick = () => {
      const remaining = (endAt - Date.now()) / 1000
      setLeft(remaining)
      if (remaining <= 0) setEndAt(null)
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [endAt])

  const running = endAt !== null
  const over = left <= 0
  const adjust = (delta: number) => {
    const next = Math.max(60, Math.min(90 * 60, length + delta))
    setLength(next)
    if (!running) setLeft(next)
    else setEndAt((e) => (e === null ? e : e + (next - length) * 1000))
  }

  return (
    <div class={`timer ${running ? "is-running" : ""} ${over ? "is-over" : ""}`} role="timer" aria-label="Exercise timer">
      <span class="timer-label">Exercise timer</span>
      <span class="timer-digits" aria-live={over ? "assertive" : "off"}>{over ? "Time" : format(left)}</span>
      <span class="timer-controls">
        <button type="button" class="btn btn-quiet" onClick={() => adjust(-60)} aria-label="One minute less" disabled={running && left < 61}>−1</button>
        {running ? (
          <button type="button" class="btn" onClick={() => { setEndAt(null) }}>
            <Icon name="pause" />Pause
          </button>
        ) : (
          <button type="button" class="btn btn-primary" onClick={() => { const from = over ? length : left; setLeft(from); setEndAt(Date.now() + from * 1000) }}>
            <Icon name="play" />{left < length && !over ? "Resume" : "Start"}
          </button>
        )}
        <button type="button" class="btn btn-quiet" onClick={() => adjust(60)} aria-label="One minute more">+1</button>
        <button type="button" class="btn btn-quiet" onClick={() => { setEndAt(null); setLeft(length) }} aria-label="Reset">
          <Icon name="restart" />
        </button>
      </span>
    </div>
  )
}
