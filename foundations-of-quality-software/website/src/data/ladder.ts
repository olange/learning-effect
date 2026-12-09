// "What catches what": the strip across the top of every section page. Rung 0 is a person
// reading; each later rung is one technique, and moves one class of defect onto a machine.
export interface Rung {
  /** Short label for the strip. */
  readonly label: string
  /** What it catches, and when. Shown on hover and on the opening page. */
  readonly catches: string
  /** One concrete example from that section's teaching demos (never from an exercise). Shown on the opening page. */
  readonly example: string
  /** The section that teaches it, or null for reading. */
  readonly section: string | null
}

export const rungs: ReadonlyArray<Rung> = [
  { label: "Reading", catches: "Problems a person or AI agent identifies during code review.", example: "Whether the change is what the product needs at all: a requirement that no check states.", section: null },
  { label: "Types", catches: "Values used where their types do not belong, before execution.", example: "`reserve(guestId, seats)` with the two arguments swapped, refused before the code runs.", section: "00" },
  { label: "Typed errors", catches: "Unhandled expected failures and handlers for errors outside the declared error type.", example: "A catch-all that turns a typo, a permission error and a null into the same default settings.", section: "01" },
  { label: "Lint", catches: "Code that type-checks but misuses the language or the library.", example: "An async callback passed to `forEach`, so nothing waits for the saves.", section: "02" },
  { label: "Tests", catches: "Incorrect behaviour for the inputs and expectations in your tests.", example: "A late fee charged for a book returned early, caught by a test that `lateFee(-3)` is 0.", section: "03" },
  { label: "Mutants", catches: "Code mutations that the test suite fails to detect.", example: "A test suite with every line covered that still passes when the code is broken on purpose.", section: "04" },
  { label: "Properties", catches: "Violations of a stated property among generated inputs.", example: "A rule such as \"decoding what you encoded gives back the input\", checked on thousands of generated values.", section: "05" },
  { label: "Attacks", catches: "Deliberately chosen inputs that expose violations of the documented rules.", example: "A reviewer's claim that a function is safe, turned into a test that fails.", section: "06" },
  { label: "Evals", catches: "Agent attempts that fail the task requirements despite appearing complete.", example: "An agent that patched the evaluator to judge every submission successful, instead of doing the task.", section: "07" },
  { label: "State machines", catches: "State transitions and operation histories that violate a model of the allowed states, written as code.", example: "Ana and Ben both get seat 12A, because their requests overlap.", section: "08" },
  { label: "Replay", catches: "Recorded inputs that reproduce a reported failure.", example: "A one-sentence complaint, \"I was told the book would be held for me, and then it wasn't\", reproduced from the recorded requests.", section: "09" },
  { label: "Telemetry", catches: "Recorded evidence for investigating failures in a running system.", example: "Every checkout that crashed since 13:00 shares one way to pay and one release, found by asking the traces.", section: "10" },
]
