// How four languages split expected errors from defects: one that makes you handle the expected kind
// (Java), one that warns (Rust), plain TypeScript, which has one channel for both, and TypeScript with
// Effect. Rendered statically. The cells were checked against each language's documentation; each row
// links to the pages, and /sources/ lists the documentation for more languages.
import type { Doc } from "../../data/languages.ts"

export interface ModelRow {
  readonly id: string
  readonly language: string
  /** HTML */
  readonly expected: string
  /** HTML */
  readonly defects: string
  readonly forced: "yes" | "warns" | "no"
  /** HTML */
  readonly forcedText: string
  readonly docs: ReadonlyArray<Doc>
}

const forcedLabel = { yes: "Yes", warns: "Warns", no: "No" } as const

export default function ErrorModels({ rows, sourcesHref }: { rows: ReadonlyArray<ModelRow>; sourcesHref: string }) {
  return (
    <div class="models">
      <div class="models-scroll">
        <table class="models-table">
          <thead>
            <tr>
              <th scope="col">Language</th>
              <th scope="col">Expected errors</th>
              <th scope="col">Defects</th>
              <th scope="col">Does the compiler make you handle expected errors?</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} class={`models-row is-${r.id}`}>
                <th scope="row">
                  {r.language}
                  <span class="models-docs">
                    {r.docs.map((d, i) => (
                      <a key={d.href} href={d.href} title={d.label} rel="noreferrer">
                        docs{r.docs.length > 1 ? ` ${i + 1}` : ""}
                      </a>
                    ))}
                  </span>
                </th>
                <td data-label="Expected errors" dangerouslySetInnerHTML={{ __html: r.expected }} />
                <td data-label="Defects" dangerouslySetInnerHTML={{ __html: r.defects }} />
                <td data-label="Compiler makes you handle it">
                  <span class={`models-forced forced-${r.forced}`}>{forcedLabel[r.forced]}</span>
                  <span class="models-forced-text" dangerouslySetInnerHTML={{ __html: r.forcedText }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="models-note">
        Each row links to the documentation it was checked against; <a href={sourcesHref}>the sources page</a> lists the documentation for nine more languages.
      </p>
    </div>
  )
}
