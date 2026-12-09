// Light and dark. The page follows the system until someone presses the toggle; the choice is
// kept in localStorage when the browser allows it. The inline script in BaseLayout applies a
// stored choice before first paint, so there is no flash.
type Theme = "light" | "dark"

const KEY = "workshop-theme"

function current(): Theme {
  const set = document.documentElement.dataset["theme"]
  if (set === "light" || set === "dark") return set
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function apply(theme: Theme): void {
  document.documentElement.dataset["theme"] = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Private windows can refuse storage. The choice then lasts for this page only.
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]")) {
    button.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme")
    button.dataset["mode"] = theme
  }
}

export function initTheme(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]")) {
    button.dataset["mode"] = current()
    button.addEventListener("click", () => apply(current() === "dark" ? "light" : "dark"))
  }
}
