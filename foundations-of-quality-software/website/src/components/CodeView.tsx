// The interactive half of CodePanel. It gets pre-highlighted HTML from the server and adds the
// toggles: views (before/after), numbered markers, the compiler's squiggles with their messages,
// and focus steps that dim every other line.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks"
import type { Diagnostic } from "../lib/snippets.ts"
import { Icon } from "./Icon.tsx"
import { PredictButton } from "./PredictReveal.tsx"
import { onTabListKey } from "../lib/tabs.ts"

export interface CodeViewView {
  readonly id: string
  readonly label: string
  readonly html: string
  readonly diagnostics: ReadonlyArray<Diagnostic>
  readonly marks: number
}

export interface CodeViewProps {
  views: ReadonlyArray<CodeViewView>
  /** A file name for the tab, such as "order.ts". */
  title?: string
  /** Offer the compiler switch. On by default when any view has diagnostics. */
  compiler?: boolean
  compilerLabel?: string
  /** Start with the squiggles showing. */
  compilerOn?: boolean
  /** Offer the markers switch. On by default when any view has marks. */
  marks?: boolean
  marksLabel?: string
  /** Groups of line numbers to step through, dimming the rest. */
  focus?: ReadonlyArray<ReadonlyArray<number>>
  /** A prediction to make before the first squiggles or markers show. */
  predict?: string
  /** The sentence that answers `predict` in words, shown once the prediction is revealed. */
  answer?: string
  /** List the diagnostics under the code while the compiler is on. Default true. */
  problems?: boolean
  /** Start on this view. */
  initialView?: string
}

interface Tip {
  readonly x: number
  readonly y: number
  readonly items: ReadonlyArray<Diagnostic>
}

export default function CodeView(props: CodeViewProps) {
  const { views, title, compilerLabel = "Compiler on", marksLabel = "Show bugs", focus = [], predict, answer, problems = true } = props
  const [viewId, setViewId] = useState(props.initialView ?? views[0]?.id ?? "")
  const view = views.find((v) => v.id === viewId) ?? views[0]
  const anyDiagnostics = views.some((v) => v.diagnostics.length > 0)
  const anyMarks = views.some((v) => v.marks > 0)
  const showCompiler = props.compiler ?? anyDiagnostics
  const showMarks = props.marks ?? anyMarks
  const [compilerOn, setCompilerOn] = useState(props.compilerOn ?? false)
  const [marksOn, setMarksOn] = useState(false)
  const [unlocked, setUnlocked] = useState(predict === undefined)
  const [focusStep, setFocusStep] = useState(-1)
  const [pinned, setPinned] = useState<number | null>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)

  // Focus and pinned lines are classes on Shiki's .line spans.
  useLayoutEffect(() => {
    const lines = body.current?.querySelectorAll<HTMLElement>(".line") ?? []
    const active = pinned !== null ? [pinned] : focusStep >= 0 ? focus[focusStep] ?? [] : []
    lines.forEach((line, index) => line.classList.toggle("is-focus", active.includes(index + 1)))
    root.current?.classList.toggle("has-focus", active.length > 0)
  }, [focusStep, pinned, viewId, focus])

  useEffect(() => setPinned(null), [viewId, compilerOn])

  if (!view) return null

  const onOver = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>(".sq") : null
    if (!target || !compilerOn || !root.current) {
      setTip(null)
      return
    }
    const ids = (target.dataset["d"] ?? "").split(" ").map(Number)
    const items = ids.map((i) => view.diagnostics[i]).filter((d): d is Diagnostic => d !== undefined)
    const box = root.current.getBoundingClientRect()
    const r = target.getBoundingClientRect()
    setTip({ x: Math.min(r.left - box.left, box.width - 320), y: r.bottom - box.top + 6, items })
  }

  const reveal = (what: "compiler" | "marks") => {
    setUnlocked(true)
    if (what === "compiler") setCompilerOn(true)
    else setMarksOn(true)
  }

  const classes = ["code", compilerOn ? "is-compiler-on" : "", marksOn ? "is-marks-on" : ""].join(" ")
  const errorCount = view.diagnostics.length

  return (
    <div class={classes} ref={root}>
      <div class="code-head">
        <div class="code-tabs" role={views.length > 1 ? "tablist" : undefined} onKeyDown={views.length > 1 ? onTabListKey : undefined}>
          {views.length > 1 ? (
            views.map((v) => (
              <button key={v.id} type="button" role="tab" aria-selected={v.id === view.id} tabIndex={v.id === view.id ? 0 : -1} class="code-tab" onClick={() => setViewId(v.id)}>
                {v.label}
              </button>
            ))
          ) : (
            <span class="code-file">{title ?? view.label}</span>
          )}
        </div>
        {compilerOn && showCompiler && (
          <span class={`code-status ${errorCount === 0 ? "is-clean" : "is-errors"}`}>
            <Icon name={errorCount === 0 ? "check" : "cross"} />
            {errorCount === 0 ? "No errors" : `${errorCount} ${errorCount === 1 ? "error" : "errors"}`}
          </span>
        )}
      </div>
      <div class="code-body" ref={body} onMouseOver={onOver} onMouseLeave={() => setTip(null)} dangerouslySetInnerHTML={{ __html: view.html }} />
      {tip && tip.items.length > 0 && (
        <div class="code-tip" style={{ left: `${Math.max(8, tip.x)}px`, top: `${tip.y}px` }} role="tooltip">
          {tip.items.map((d, i) => (
            <div key={i} class="code-tip-item">
              <span class="code-tip-code">{d.source === "lint" ? `lint ${d.code}` : d.code}</span>
              <span class="code-tip-msg">{d.message}</span>
            </div>
          ))}
        </div>
      )}
      {(showCompiler || showMarks || focus.length > 0) && (
        <div class="code-controls">
          {!unlocked && predict !== undefined ? (
            <PredictButton prompt={predict} label={showCompiler ? (compilerLabel === "Compiler on" ? "Run the compiler" : compilerLabel.replace(/ on$/, "")) : marksLabel} onReveal={() => reveal(showCompiler ? "compiler" : "marks")} />
          ) : (
            <>
              {showMarks && (
                <button type="button" class="btn" aria-pressed={marksOn} onClick={() => setMarksOn(!marksOn)}>
                  <Icon name="eye" />
                  {marksLabel}
                </button>
              )}
              {showCompiler && (
                <button type="button" class="btn btn-toggle" aria-pressed={compilerOn} onClick={() => setCompilerOn(!compilerOn)}>
                  <Icon name="bolt" />
                  {/* The name stays fixed for screen readers (aria-pressed says the state); the eye gets "on" or "off". */}
                  {compilerLabel.replace(/ on$/, "")}
                  <span class="toggle-state" aria-hidden="true">{compilerOn ? "on" : "off"}</span>
                </button>
              )}
            </>
          )}
          {focus.length > 0 && (
            <span class="code-focus">
              <button type="button" class="btn btn-quiet" onClick={() => setFocusStep(Math.max(-1, focusStep - 1))} disabled={focusStep < 0} aria-label="Previous focus">
                ‹
              </button>
              <span class="code-focus-label">{focusStep < 0 ? "Focus" : `Focus ${focusStep + 1} / ${focus.length}`}</span>
              <button type="button" class="btn btn-quiet" onClick={() => setFocusStep(Math.min(focus.length - 1, focusStep + 1))} disabled={focusStep >= focus.length - 1} aria-label="Next focus">
                ›
              </button>
            </span>
          )}
        </div>
      )}
      {answer && predict !== undefined && unlocked && <p class="reveal-answer code-answer">{answer}</p>}
      {problems && compilerOn && view.diagnostics.length > 0 && (
        <ol class="code-problems" aria-label="Problems">
          {view.diagnostics.map((d, i) => (
            <li key={i}>
              <button type="button" class={`code-problem ${pinned === d.line ? "is-pinned" : ""}`} onClick={() => setPinned(pinned === d.line ? null : d.line)}>
                <span class="code-problem-where">{d.line}:{d.col}</span>
                <span class="code-problem-code">{d.source === "lint" ? d.code : d.code}</span>
                <span class="code-problem-msg">{d.message}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
