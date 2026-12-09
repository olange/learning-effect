// Compiler flags and lint rules that make the compiler stricter. Pick a row, then switch it on:
// the snippet shows what tsc 7 or the linter says about it with the setting on.
import { useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import type { Diagnostic } from "../../lib/snippets.ts"

export interface Setting {
  readonly id: string
  readonly name: string
  readonly kind: "tsconfig" | "lint"
  /** HTML: inline code allowed. */
  readonly does: string
  /** HTML: inline code allowed. */
  readonly catches: string
  /** The escape hatch from "Four ways to make it compile" that this setting closes, if any: "!", "as", "any", "@ts-ignore". */
  readonly closes?: string
  /** Shown before "more settings": the settings the page used. */
  readonly primary?: boolean
  readonly off: { readonly html: string; readonly diagnostics: ReadonlyArray<Diagnostic> }
  readonly on: { readonly html: string; readonly diagnostics: ReadonlyArray<Diagnostic> }
}

export default function StrictSettings({ settings: allSettings }: { settings: ReadonlyArray<Setting> }) {
  const [showAll, setShowAll] = useState(false)
  const ordered = [...allSettings.filter((s) => s.primary), ...allSettings.filter((s) => !s.primary)]
  const hiddenCount = allSettings.filter((s) => !s.primary).length
  const settings = showAll ? ordered : ordered.filter((s) => s.primary)
  const [selected, setSelected] = useState(settings[0]?.id ?? "")
  const [on, setOn] = useState<ReadonlyArray<string>>([])
  const current = settings.find((s) => s.id === selected) ?? settings[0]
  if (!current) return null
  const isOn = on.includes(current.id)
  const view = isOn ? current.on : current.off
  const detail = useRef<HTMLDivElement>(null)
  // Where the list and the code are stacked, bring the code into view after a switch.
  const reveal = () => {
    if (window.matchMedia("(max-width: 1000px)").matches) detail.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }
  const toggle = (id: string) => {
    setOn(on.includes(id) ? on.filter((x) => x !== id) : [...on, id])
    reveal()
  }
  return (
    <div class="strict">
      <ul class="strict-list" role="listbox" aria-label="Settings">
        {settings.map((s) => (
          <li key={s.id} role="option" aria-selected={s.id === current.id} class={`strict-row ${s.id === current.id ? "is-selected" : ""}`}>
            <button type="button" class="strict-pick" onClick={() => { setSelected(s.id); reveal() }}>
              <span class={`strict-kind kind-${s.kind}`}>{s.kind}</span>
              <code class="strict-name">{s.name}</code>
              {s.closes && <span class="strict-closes">closes the <code>{s.closes}</code> escape hatch</span>}
              <span class="strict-does" dangerouslySetInnerHTML={{ __html: s.does }} />
            </button>
            <button
              type="button"
              class={`switch ${on.includes(s.id) ? "is-on" : ""}`}
              role="switch"
              aria-checked={on.includes(s.id)}
              aria-label={`${s.name} ${on.includes(s.id) ? "on" : "off"}`}
              onClick={() => { setSelected(s.id); toggle(s.id) }}
            >
              <i />
            </button>
          </li>
        ))}
        {hiddenCount > 0 && (
          <li class="strict-more">
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
              {showAll ? "Show fewer settings" : `Show ${hiddenCount} more settings`}
            </button>
          </li>
        )}
      </ul>
      <div class="strict-detail" ref={detail}>
        <div class="strict-detail-head">
          <code class="strict-detail-name">{current.name}</code>
          <button type="button" class={`switch switch-lg ${isOn ? "is-on" : ""}`} role="switch" aria-checked={isOn} aria-label={`${current.name} ${isOn ? "on" : "off"}`} onClick={() => toggle(current.id)}>
            <i />
          </button>
          <span class="strict-state">{isOn ? "On" : "Off"}</span>
        </div>
        <p class="strict-catches"><strong>Catches:</strong> <span dangerouslySetInnerHTML={{ __html: current.catches }} /></p>
        <div class={`code ${isOn ? "is-compiler-on" : ""}`}>
          <div class="code-head">
            <span class="code-file">{current.kind === "lint" ? "lint" : "tsc"} {isOn ? "with" : "without"} {current.name}</span>
            <span class={`code-status ${view.diagnostics.length === 0 ? "is-clean" : "is-errors"}`}>
              <Icon name={view.diagnostics.length === 0 ? "check" : "cross"} />
              {view.diagnostics.length === 0 ? "No errors" : `${view.diagnostics.length} ${view.diagnostics.length === 1 ? "error" : "errors"}`}
            </span>
          </div>
          <div class="code-body" dangerouslySetInnerHTML={{ __html: view.html }} />
        </div>
        {view.diagnostics.length > 0 && (
          <ol class="code-problems">
            {view.diagnostics.map((d, i) => (
              <li key={i}>
                <span class="code-problem">
                  <span class="code-problem-where">{d.line}:{d.col}</span>
                  <span class="code-problem-code">{d.code}</span>
                  <span class="code-problem-msg">{d.message}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
