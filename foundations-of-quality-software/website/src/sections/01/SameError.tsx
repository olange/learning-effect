// One error, three layers. readFile cannot know whether the file must exist. loadConfig can, so
// that is where the error is converted: to a domain error, or to a defect. The code is real and
// type-checks; the signatures shown are the ones tsc accepts.
import { useState } from "preact/hooks"

export interface Layer {
  readonly id: string
  readonly name: string
  /** What this layer knows about a missing file. */
  readonly knows: string
}

type Choice = "domain" | "defect"

export interface SameErrorProps {
  layers: ReadonlyArray<Layer>
  readHtml: string
  domainHtml: string
  defectHtml: string
}

const result: Record<Choice, { lane: string; tag: string; note: string }> = {
  domain: { lane: "Expected, in E", tag: "ConfigMissing", note: "Still in E, in words startServer understands. The caller can tell the person which file to create. This settles the sort's \"File not found\" card: expected, at the layer that knows what the file is." },
  defect: { lane: "Defect, outside E", tag: "die", note: "Out of E. Nothing above can do better than stop, so the edge reports it." },
}

export default function SameError({ layers, readHtml, domainHtml, defectHtml }: SameErrorProps) {
  const [picked, setPicked] = useState("readFile")
  const [choice, setChoice] = useState<Choice | null>(null)
  const layer = layers.find((l) => l.id === picked) ?? layers[0]
  if (!layer) return null
  return (
    <div class="same">
      <ol class="same-stack" aria-label="The call stack, top first">
        {[...layers].reverse().map((l) => (
          <li key={l.id}>
            <button type="button" class={`same-layer ${l.id === picked ? "is-picked" : ""}`} aria-pressed={l.id === picked} onClick={() => setPicked(l.id)}>
              <code>{l.name}</code>
              {l.id === "readFile" && <span class="same-tag tag-file">FileNotFound</span>}
              {l.id === "loadConfig" && choice && <span class={`same-tag ${choice === "domain" ? "tag-domain" : "tag-defect"}`}>{result[choice].tag}</span>}
            </button>
          </li>
        ))}
      </ol>
      <div class="same-detail">
        <p class="eyebrow">What {layer.name} knows</p>
        <p class="same-knows">{layer.knows}</p>
        {layer.id === "readFile" && <div class="code"><div class="code-body" dangerouslySetInnerHTML={{ __html: readHtml }} /></div>}
        {layer.id === "loadConfig" && (
          <>
            <div class="same-choice" role="group" aria-label="Convert the error">
              <button type="button" class="btn" aria-pressed={choice === "domain"} onClick={() => setChoice("domain")}>Make it <code>ConfigMissing</code></button>
              <button type="button" class="btn" aria-pressed={choice === "defect"} onClick={() => setChoice("defect")}>Make it a defect</button>
            </div>
            {choice && (
              <>
                <p class={`same-lane lane-${choice}`}>
                  <span class="same-tag tag-file">FileNotFound</span>
                  <span aria-hidden="true">→</span>
                  <span class={`same-tag ${choice === "domain" ? "tag-domain" : "tag-defect"}`}>{result[choice].tag}</span>
                  <span class="same-lane-name">{result[choice].lane}</span>
                </p>
                <p class="same-note">{result[choice].note}</p>
                <div class="code"><div class="code-body" dangerouslySetInnerHTML={{ __html: choice === "domain" ? domainHtml : defectHtml }} /></div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
