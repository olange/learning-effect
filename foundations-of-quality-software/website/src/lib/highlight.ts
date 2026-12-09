// Build-time syntax highlighting with Shiki, the highlighter Astro ships. Runs only on the server:
// pages pass the resulting HTML to islands as a string, so no highlighter reaches the browser.
import { createHighlighter, type DecorationItem, type Highlighter, type ShikiTransformer } from "shiki"
import type { Diagnostic } from "./snippets.ts"

export type Lang = "ts" | "tsx" | "js" | "json" | "sh" | "text"

let highlighter: Promise<Highlighter> | undefined

function get(): Promise<Highlighter> {
  highlighter ??= createHighlighter({
    themes: ["github-light", "github-dark-dimmed"],
    langs: ["ts", "tsx", "js", "json", "sh"],
  })
  return highlighter
}

export interface HighlightOptions {
  readonly lang?: Lang
  /** Squiggles, drawn as <span class="sq" data-d="index into diagnostics">. */
  readonly diagnostics?: ReadonlyArray<Diagnostic>
  /** Numbered markers, drawn as data-mark on the line. */
  readonly marks?: ReadonlyArray<{ readonly line: number; readonly n: number }>
}

/** Merge overlapping ranges: Shiki refuses decorations that cross each other. */
function decorations(code: string, diagnostics: ReadonlyArray<Diagnostic>): DecorationItem[] {
  const lines = code.split("\n")
  const clamp = (line: number, col: number) => {
    const l = Math.max(1, Math.min(line, lines.length))
    const text = lines[l - 1] ?? ""
    return { line: l - 1, character: Math.max(0, Math.min(col - 1, text.length)) }
  }
  const offset = (p: { line: number; character: number }) =>
    lines.slice(0, p.line).reduce((sum, text) => sum + text.length + 1, 0) + p.character
  const ranges = diagnostics
    .map((d, index) => {
      const start = clamp(d.line, d.col)
      let end = clamp(d.endLine, d.endCol)
      if (offset(end) <= offset(start)) end = { line: start.line, character: Math.min(start.character + 1, (lines[start.line] ?? "").length) }
      return { start, end, from: offset(start), to: offset(end), ids: [index] }
    })
    .filter((r) => r.to > r.from)
    .sort((a, b) => a.from - b.from)
  const merged: typeof ranges = []
  for (const range of ranges) {
    const last = merged.at(-1)
    if (last && range.from < last.to) {
      if (range.to > last.to) {
        last.to = range.to
        last.end = range.end
      }
      last.ids.push(...range.ids)
    } else merged.push({ ...range, ids: [...range.ids] })
  }
  return merged.map((r) => ({
    start: r.start,
    end: r.end,
    properties: { class: `sq sq-${diagnostics[r.ids[0] ?? 0]?.source ?? "tsc"}`, "data-d": r.ids.join(" ") },
  }))
}

function markLines(marks: ReadonlyArray<{ readonly line: number; readonly n: number }>): ShikiTransformer {
  const byLine = new Map(marks.map((m) => [m.line, m.n]))
  return {
    name: "workshop-marks",
    line(node, line) {
      const n = byLine.get(line)
      if (n !== undefined) node.properties["data-mark"] = String(n)
    },
  }
}

export async function highlight(code: string, options: HighlightOptions = {}): Promise<string> {
  const shiki = await get()
  const lang = options.lang ?? "ts"
  return shiki.codeToHtml(code, {
    lang: lang === "text" ? "text" : lang,
    themes: { light: "github-light", dark: "github-dark-dimmed" },
    defaultColor: false,
    decorations: options.diagnostics ? decorations(code, options.diagnostics) : [],
    transformers: options.marks && options.marks.length > 0 ? [markLines(options.marks)] : [],
  })
}
