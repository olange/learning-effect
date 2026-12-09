// Presenter mode for teach pages. Every [data-beat] element is one step. In presenter mode one
// beat fills the screen, ← and → step through them, F toggles full screen, P or Esc leaves.
// The mode also starts from ?present in the URL. The current beat is kept in the URL hash.
//
// A beat taller than the screen is zoomed out to fit, down to a floor that keeps text legible
// (MIN_ROOT_PX for the root font size). Past the floor the page scrolls, and the bar says so.
// Before giving up to scrolling, the tallest boxes in the beat are capped: code, tables and
// terminals then scroll inside themselves, and drawings scale down, and the rest of the beat stays on screen.
// The fit is redone when the window resizes, fonts load, or the beat's content changes (an island
// hydrates, a reveal opens), so a beat always fits the state it is in.

const MIN_ROOT_PX = 12
const MIN_ZOOM = 0.5
const MIN_BOX = 160
const MIN_DRAWING = 280
const MIN_VISIBLE = 160
const MIN_VISIBLE_TABLE = 300
const SCROLLABLE_TEXT = ".chart-foot, .predict-notes-body"

const editable = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  if (target instanceof HTMLInputElement) return target.type !== "checkbox" && target.type !== "radio" && target.type !== "button"
  return false
}

export function initPresenter(): void {
  const beats = Array.from(document.querySelectorAll<HTMLElement>("[data-beat]"))
  const bar = document.querySelector<HTMLElement>("[data-present-bar]")
  if (beats.length === 0 || !bar) return
  const root = document.documentElement
  const fill = bar.querySelector<HTMLElement>("[data-present-fill]")
  const count = bar.querySelector<HTMLElement>("[data-present-count]")
  const name = bar.querySelector<HTMLElement>("[data-present-name]")
  const more = bar.querySelector<HTMLElement>("[data-present-more]")
  let index = 0

  const presenting = () => root.classList.contains("present")

  function show(next: number): void {
    index = Math.max(0, Math.min(beats.length - 1, next))
    beats.forEach((beat, i) => {
      beat.toggleAttribute("data-current", i === index)
    })
    const beat = beats[index]
    if (!beat) return
    if (fill) fill.style.width = `${((index + 1) / beats.length) * 100}%`
    if (count) count.textContent = `${index + 1} / ${beats.length}`
    if (name) name.textContent = beat.dataset["title"] ?? ""
    history.replaceState(null, "", `${location.pathname}${location.search}#${beat.id}`)
    fit()
    window.scrollTo({ top: 0 })
    watch(beat)
  }

  // Zoom the current beat out until it fits between the ladder and the bar.
  function fit(): void {
    if (!presenting()) return
    const beat = beats[index]
    const inner = beat?.querySelector<HTMLElement>(".beat-inner")
    if (!beat || !inner) return
    const top = document.querySelector<HTMLElement>(".ladder-wrap")?.offsetHeight ?? 0
    const bottom = bar?.offsetHeight ?? 0
    root.style.setProperty("--present-top", `${top}px`)
    root.style.setProperty("--present-bottom", `${bottom}px`)
    const style = getComputedStyle(beat)
    const avail = window.innerHeight - top - bottom - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    uncap(beat)
    const rootPx = parseFloat(getComputedStyle(root).fontSize) || 16
    const floor = Math.min(1, Math.max(MIN_ZOOM, MIN_ROOT_PX / rootPx))
    const heightAt = (zoom: number): number => {
      inner.style.zoom = zoom === 1 ? "" : String(zoom)
      return inner.getBoundingClientRect().height
    }
    // The largest zoom in [floor, 1] at which the beat fits, or the floor if none does.
    const best = (): number => {
      if (heightAt(1) <= avail) return 1
      if (heightAt(floor) > avail) return floor
      let lo = floor
      let hi = 1
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2
        if (heightAt(mid) <= avail) lo = mid
        else hi = mid
      }
      return Math.floor(lo * 100) / 100
    }
    // A tall beat may fit better with its heading beside the content instead of above it:
    // projectors are wide. Use the side layout only when it buys a clearly larger zoom.
    beat.removeAttribute("data-side")
    let zoom = best()
    if (zoom < 0.9 && window.innerWidth >= 1000 && !beat.hasAttribute("data-no-side")) {
      beat.setAttribute("data-side", "")
      const side = best()
      // At the floor neither fits: keep whichever is shorter, as it leaves less to scroll.
      const stuck = side === floor && zoom === floor
      const sideHeight = stuck ? heightAt(floor) : 0
      if (stuck) beat.removeAttribute("data-side")
      if (stuck ? sideHeight < heightAt(floor) - 1 : side > zoom + 0.06) {
        beat.setAttribute("data-side", "")
        zoom = side
      } else beat.removeAttribute("data-side")
    }
    if (heightAt(zoom) > avail + 1) cap(inner, zoom, avail, heightAt)
    heightAt(zoom)
    // Running into the beat's own bottom padding is not worth a scroll cue.
    const overflow = document.documentElement.scrollHeight > window.innerHeight + parseFloat(style.paddingBottom)
    beat.toggleAttribute("data-overflow", overflow)
    if (more) more.hidden = !overflow
    observer.takeRecords()
  }

  // Shorten the tallest boxes that already scroll sideways (code, terminals, wide tables) so they
  // scroll inside themselves, until the beat fits or every box is down to a useful minimum.
  function cap(inner: HTMLElement, zoom: number, avail: number, heightAt: (zoom: number) => number): void {
    const boxes = Array.from(inner.querySelectorAll<HTMLElement | SVGSVGElement>("*"))
      .filter((el) => {
        if (el.getBoundingClientRect().height / zoom <= MIN_BOX * 1.5) return false
        // A drawing scales down inside its own box; a scrolling box scrolls.
        if (el instanceof SVGSVGElement) return !el.closest("button")
        // Long notes under a chart, and opened discussion notes, may scroll inside themselves too.
        if (el.matches(SCROLLABLE_TEXT)) return true
        const overflow = getComputedStyle(el).overflowX
        return overflow === "auto" || overflow === "scroll"
      })
    // Outermost boxes only: shortening a box also shortens what is inside it.
    const before = heightAt(zoom)
    const outer = boxes
      .filter((box) => !boxes.some((other) => other !== box && other.contains(box)))
      // Only boxes whose shortening shortens the beat: not one beside a taller neighbour.
      .filter((box) => {
        const height = box.getBoundingClientRect().height / zoom
        box.style.maxHeight = `${Math.floor(height - 48)}px`
        const helps = before - heightAt(zoom) > 12 * zoom
        box.style.removeProperty("max-height")
        return helps
      })
    if (outer.length === 0) return
    const local = new Map(outer.map((box) => [box, box.getBoundingClientRect().height / zoom]))
    // The minimum is also kept on screen (MIN_VISIBLE px after the zoom), so a box shortened at a
    // small zoom still shows a useful amount: several rows of a table, several lines of code.
    const least = (box: Element): number => {
      const floor = box instanceof SVGSVGElement ? MIN_DRAWING : MIN_BOX
      const visible = box.querySelector("table") || box instanceof HTMLTableElement ? MIN_VISIBLE_TABLE : MIN_VISIBLE
      return Math.max(floor, visible / zoom)
    }
    // Share the excess among the boxes in proportion to how far each can shrink. A box beside a
    // taller one may not shorten the beat, so take a few passes on what is left.
    for (let pass = 0; pass < 3; pass++) {
      const excess = (heightAt(zoom) - avail) / zoom
      if (excess <= 1) break
      const room = outer.map((box) => Math.max(0, (local.get(box) ?? 0) - least(box)))
      const total = room.reduce((sum, r) => sum + r, 0)
      if (total <= 1) break
      outer.forEach((box, i) => {
        const take = Math.min(room[i] ?? 0, (excess * (room[i] ?? 0)) / total)
        const next = Math.floor((local.get(box) ?? 0) - take)
        local.set(box, next)
        box.style.maxHeight = `${next}px`
        if (!(box instanceof SVGSVGElement)) box.style.overflowY = "auto"
        box.setAttribute("data-present-capped", "")
      })
    }
  }

  function uncap(beat: HTMLElement): void {
    for (const box of beat.querySelectorAll<HTMLElement | SVGSVGElement>("[data-present-capped]")) {
      box.style.removeProperty("max-height")
      box.style.removeProperty("overflow-y")
      box.removeAttribute("data-present-capped")
    }
  }

  // Refit when the current beat's content changes. fit() drops the records of its own writes.
  let timer: number | undefined
  const observer = new MutationObserver((records) => {
    if (records.length === 0) return
    window.clearTimeout(timer)
    timer = window.setTimeout(fit, 120)
  })
  function watch(beat: HTMLElement): void {
    observer.disconnect()
    observer.observe(beat, { subtree: true, childList: true, characterData: true, attributes: true })
  }

  function nearest(): number {
    const fromHash = beats.findIndex((beat) => `#${beat.id}` === location.hash)
    if (fromHash >= 0) return fromHash
    const visible = beats.findIndex((beat) => beat.getBoundingClientRect().bottom > window.innerHeight * 0.3)
    return Math.max(0, visible)
  }

  function enter(): void {
    const start = nearest()
    root.classList.add("present")
    if (bar) bar.hidden = false
    show(start)
  }

  function leave(): void {
    root.classList.remove("present")
    if (bar) bar.hidden = true
    observer.disconnect()
    beats.forEach((beat) => {
      beat.removeAttribute("data-current")
      beat.removeAttribute("data-overflow")
      beat.removeAttribute("data-side")
      beat.querySelector<HTMLElement>(".beat-inner")?.style.removeProperty("zoom")
      uncap(beat)
    })
    if (more) more.hidden = true
    if (document.fullscreenElement) void document.exitFullscreen()
    beats[index]?.scrollIntoView({ block: "start" })
  }

  function toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.().catch(() => undefined)
  }

  for (const button of document.querySelectorAll<HTMLElement>("[data-present-toggle]")) {
    button.addEventListener("click", () => (presenting() ? leave() : enter()))
  }
  bar.querySelector("[data-present-prev]")?.addEventListener("click", () => show(index - 1))
  bar.querySelector("[data-present-next]")?.addEventListener("click", () => show(index + 1))
  bar.querySelector("[data-present-fullscreen]")?.addEventListener("click", toggleFullscreen)

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
    if (editable(event.target)) return
    const key = event.key
    if (key === "p" || key === "P") {
      event.preventDefault()
      if (presenting()) leave()
      else enter()
      return
    }
    if (key === "f" || key === "F") {
      event.preventDefault()
      toggleFullscreen()
      return
    }
    if (!presenting()) return
    if (key === "ArrowRight" || key === "PageDown" || (key === " " && !(event.target instanceof HTMLButtonElement))) {
      event.preventDefault()
      show(index + 1)
    } else if (key === "ArrowLeft" || key === "PageUp") {
      event.preventDefault()
      show(index - 1)
    } else if (key === "Home") {
      event.preventDefault()
      show(0)
    } else if (key === "End") {
      event.preventDefault()
      show(beats.length - 1)
    } else if (key === "Escape" && !document.fullscreenElement) {
      leave()
    }
  })

  window.addEventListener("resize", () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(fit, 80)
  })
  void document.fonts?.ready.then(fit)

  if (new URLSearchParams(location.search).has("present")) enter()
}
