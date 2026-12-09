// Turn `backticks` in a plain string into <code>, escaping everything else. For short copy in
// props (steps, gates, prompts) that needs a file name or a command in it.
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export function inline(text: string): string {
  return text
    .split("`")
    .map((part, i) => (i % 2 === 1 ? `<code>${escape(part)}</code>` : escape(part)))
    .join("")
}
