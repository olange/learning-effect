// Keeps the ladder picture closed until the room has answered every row of "Which check catches
// it?", because the ladder labels each rung with the defect it is built for: the table's answers.
// The presenter can open it early with "Show it now".
import type { ComponentChildren } from "preact"
import { useEffect, useState } from "preact/hooks"
import { TABLE_DONE } from "./PickYourRungs.tsx"

export default function TableGate({ children }: { children?: ComponentChildren }) {
  const [done, setDone] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const finish = () => setDone(true)
    if ((window as unknown as Record<string, boolean | undefined>)[TABLE_DONE]) finish()
    window.addEventListener(TABLE_DONE, finish)
    return () => window.removeEventListener(TABLE_DONE, finish)
  }, [])
  return (
    <div class="table-gate">
      {!open && (
        <div class="gate-lock card">
          <p>{done ? "Every row of the table is answered." : "Answer every row of “Which check catches it?” first: this ladder labels each rung with the defect it is built for, so it is the table's answer key."}</p>
          <div class="code-controls">
            <button type="button" class="btn btn-primary" disabled={!done} onClick={() => setOpen(true)}>Show the whole ladder</button>
            {!done && <button type="button" class="btn btn-quiet" onClick={() => setOpen(true)}>Show it now</button>}
          </div>
        </div>
      )}
      <div hidden={!open}>{children}</div>
    </div>
  )
}
