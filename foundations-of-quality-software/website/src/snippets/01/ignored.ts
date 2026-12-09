// @expect default 0
// @run
// #region save
type Result = { readonly ok: true } | { readonly ok: false; readonly error: string }

const disk = new Map<string, string>()
let free = 0 // the disk is full

function writeNote(name: string, text: string): Result {
  if (text.length > free) return { ok: false, error: "disk full" }
  disk.set(name, text)
  return { ok: true }
}

function saveNote(name: string, text: string): string {
  writeNote(name, text)
  return "Saved."
}

console.log(saveNote("todo.txt", "buy milk"))
console.log(`todo.txt on disk: ${disk.get("todo.txt") ?? "(nothing)"}`)
// #endregion
