// The reading gap: lines an agent writes over a working day, against lines a careful person can
// review. Illustrative: both rates are assumptions, set with the sliders.
import { useState } from "preact/hooks"
import ChartFrame from "../../components/charts/ChartFrame.tsx"
import LineChart from "../../components/charts/LineChart.tsx"

const HOURS = 8

const nice = (n: number) => {
  const step = 10 ** Math.floor(Math.log10(n))
  return Math.ceil(n / step) * step
}

export default function ReadingGap() {
  const [write, setWrite] = useState(600)
  const [read, setRead] = useState(150)
  const hours = Array.from({ length: HOURS + 1 }, (_, h) => h)
  const written = hours.map((h) => [h, write * h] as const)
  const reviewed = hours.map((h) => [h, Math.min(write * h, read * h)] as const)
  const top = nice(write * HOURS)
  const unread = Math.max(0, (write - read) * HOURS)
  const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : String(n))
  return (
    <ChartFrame kind="illustrative" title="Lines over one working day" note="Assumptions: an eight-hour day, both rates steady, and review starts as soon as code exists.">
      <div class="gap-controls">
        <label class="slider">
          <span class="slider-label"><i class="key key-check" />Agent writes</span>
          <input type="range" min={100} max={3000} step={50} value={write} onInput={(e) => setWrite(Number(e.currentTarget.value))} />
          <output class="slider-value">{write} lines an hour</output>
        </label>
        <label class="slider">
          <span class="slider-label"><i class="key key-reader" />A person reviews</span>
          <input type="range" min={50} max={800} step={25} value={read} onInput={(e) => setRead(Number(e.currentTarget.value))} />
          <output class="slider-value">{read} lines an hour</output>
        </label>
      </div>
      <LineChart
        label={`Written ${fmt(write * HOURS)} lines, reviewed ${fmt(Math.min(write, read) * HOURS)} by the end of the day`}
        lines={[
          { id: "written", label: "Written", points: written, color: "var(--check)" },
          { id: "reviewed", label: "Reviewed", points: reviewed, color: "var(--reader)" },
        ]}
        x={{ domain: [0, HOURS], ticks: [0, 2, 4, 6, 8], format: (h) => `${h} h` }}
        y={{ domain: [0, top], ticks: [0, top / 2, top], format: fmt }}
        gap={{ between: ["written", "reviewed"], label: unread > 0 ? `${fmt(unread)} unread` : "none unread" }}
      />
    </ChartFrame>
  )
}
