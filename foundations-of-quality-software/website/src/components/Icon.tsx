// A few line icons, drawn on a 24px grid with a 2px stroke so they match the illustrations.
const paths = {
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z",
  play: "M8 5v14l11-7z",
  pause: "M8 5v14M16 5v14",
  step: "M6 5v14l9-7zM18 5v14",
  restart: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4",
  check: "M5 12.5l4.5 4.5L19 7.5",
  cross: "M6 6l12 12M18 6L6 18",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  flip: "M4 7h13l-3-3M20 17H7l3 3",
  clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
  arrow: "M5 12h14M13 6l6 6-6 6",
  bolt: "M13 3L5 14h6l-1 7 8-11h-6z",
  copy: "M9 9h10v10H9zM5 15V5h10",
  chat: "M4 5h16v11H10l-5 4v-4H4z",
} as const

export type IconName = keyof typeof paths

export function Icon({ name, class: className }: { name: IconName; class?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={2} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={className}>
      <path d={paths[name]} />
    </svg>
  )
}
