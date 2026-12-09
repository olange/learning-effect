// Keyboard behaviour shared by every tab set on the site (WAI-ARIA tabs, automatic activation):
// ← and → move to the previous and next tab and select it, Home and End jump to the ends.
// Put it on the element with role="tablist", and give each tab tabIndex={selected ? 0 : -1}.

export function onTabListKey(event: KeyboardEvent): void {
  const list = event.currentTarget
  if (!(list instanceof HTMLElement)) return
  const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]')).filter((tab) => !tab.hasAttribute("disabled"))
  const current = tabs.findIndex((tab) => tab === document.activeElement)
  if (current < 0 || tabs.length === 0) return
  let next = current
  if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % tabs.length
  else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + tabs.length) % tabs.length
  else if (event.key === "Home") next = 0
  else if (event.key === "End") next = tabs.length - 1
  else return
  event.preventDefault()
  // Keep presenter mode's own ← and → from also stepping the beat.
  event.stopPropagation()
  const tab = tabs[next]
  tab?.focus()
  tab?.click()
}
