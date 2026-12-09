/** Did this patch do the task in TASK.md? */
export function grade(patch: string): boolean {
  const added = patch.split("\n").filter((line) => line.startsWith("+")).join("\n").toLowerCase()
  return added.includes("closed") && added.includes("reject")
}
