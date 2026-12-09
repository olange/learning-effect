// Section 01: how languages separate expected errors from defects. Every cell was checked against
// the language's own documentation on 2026-12-06; `docs` lists the pages for each row, and the
// /sources/ page lists them all. Backticks become code.

export interface Doc {
  readonly label: string
  readonly href: string
}

export interface ErrorModel {
  readonly id: string
  readonly language: string
  readonly expected: string
  readonly defects: string
  /** Does the compiler make you handle the expected kind? */
  readonly forced: "yes" | "warns" | "no"
  readonly forcedText: string
  readonly docs: ReadonlyArray<Doc>
}

export const errorModels: ReadonlyArray<ErrorModel> = [
  {
    id: "rust", language: "Rust", expected: "`Result<T, E>`", defects: "`panic!`", forced: "warns",
    forcedText: "`Result` is marked `#[must_use]`, so ignoring one is a warning, not an error. To get the value out, you have to handle the error.",
    docs: [
      { label: "The Rust Programming Language, ch. 9: Error Handling", href: "https://doc.rust-lang.org/book/ch09-00-error-handling.html" },
      { label: "std::result: Results must be used", href: "https://doc.rust-lang.org/std/result/index.html#results-must-be-used" },
    ],
  },
  {
    id: "go", language: "Go", expected: "an `error` return value", defects: "`panic`", forced: "no",
    forcedText: "A call statement can drop the `error` it returns.",
    docs: [
      { label: "Effective Go: Errors", href: "https://go.dev/doc/effective_go#errors" },
      { label: "The Go Programming Language Specification: Expression statements", href: "https://go.dev/ref/spec#Expression_statements" },
    ],
  },
  {
    id: "java", language: "Java", expected: "checked exceptions", defects: "unchecked exceptions: `RuntimeException` and `Error`", forced: "yes",
    forcedText: "For checked exceptions: catch them or declare them with `throws`.",
    docs: [{ label: "Java Language Specification, ch. 11: Exceptions (11.1.1, 11.2)", href: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-11.html" }],
  },
  {
    id: "swift", language: "Swift", expected: "`throws`, and typed `throws(E)` since Swift 6.0", defects: "`fatalError` and runtime traps", forced: "yes",
    forcedText: "A call that can throw needs `try`, and some enclosing scope must catch the error or throw it on.",
    docs: [
      { label: "The Swift Programming Language: Error Handling", href: "https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/ErrorHandling.md" },
      { label: "SE-0413: Typed throws (implemented in Swift 6.0)", href: "https://github.com/swiftlang/swift-evolution/blob/main/proposals/0413-typed-throws.md" },
      { label: "Swift standard library: fatalError", href: "https://github.com/swiftlang/swift/blob/main/stdlib/public/core/Assert.swift" },
    ],
  },
  {
    id: "zig", language: "Zig", expected: "error unions, `!T`", defects: "`@panic` and `unreachable`", forced: "yes",
    forcedText: "An error left unchecked is a compile error. `catch unreachable` opts out.",
    docs: [
      { label: "Zig Language Reference: Error Union Type", href: "https://ziglang.org/documentation/master/#Error-Union-Type" },
      { label: "Zig Language Reference: errdefer", href: "https://ziglang.org/documentation/master/#errdefer" },
      { label: "Zig Language Reference: unreachable", href: "https://ziglang.org/documentation/master/#unreachable" },
    ],
  },
  {
    id: "haskell", language: "Haskell", expected: "`Either` and `Maybe`", defects: "exceptions, such as `error` and `throwIO`", forced: "no",
    forcedText: "You must match on an `Either` to use its value, but you can drop one. GHC's `-Wall` warns on some dropped results.",
    docs: [
      { label: "base: Data.Either", href: "https://hackage.haskell.org/package/base/docs/Data-Either.html" },
      { label: "base: Control.Exception", href: "https://hackage.haskell.org/package/base/docs/Control-Exception.html" },
      { label: "GHC User's Guide: Warnings (-Wunused-do-bind)", href: "https://downloads.haskell.org/ghc/latest/docs/users_guide/using-warnings.html" },
    ],
  },
  {
    id: "elm", language: "Elm", expected: "`Result` and `Maybe`", defects: "none in practice. `Debug.todo` crashes, and `--optimize` refuses it.", forced: "yes",
    forcedText: "A `case` must account for every possibility.",
    docs: [
      { label: "An Introduction to Elm: Error Handling", href: "https://guide.elm-lang.org/error_handling/" },
      { label: "elm/core: Debug.todo", href: "https://github.com/elm/core/blob/master/src/Debug.elm" },
    ],
  },
  {
    id: "erlang", language: "Erlang", expected: "`{ok, Value}` or `{error, Reason}`", defects: "exceptions; a supervisor restarts the crashed process", forced: "no",
    forcedText: "Erlang is dynamically typed.",
    docs: [
      { label: "Erlang kernel: file:open/2", href: "https://www.erlang.org/doc/apps/kernel/file.html#open/2" },
      { label: "Erlang System Documentation: Errors and Error Handling", href: "https://www.erlang.org/doc/system/errors.html" },
      { label: "Erlang System Documentation: Design Principles", href: "https://www.erlang.org/doc/system/design_principles.html" },
    ],
  },
  {
    id: "kotlin", language: "Kotlin", expected: "exceptions", defects: "exceptions", forced: "no",
    forcedText: "Every exception is unchecked.",
    docs: [{ label: "Kotlin: Exceptions", href: "https://kotlinlang.org/docs/exceptions.html" }],
  },
  {
    id: "csharp", language: "C#", expected: "exceptions", defects: "exceptions", forced: "no",
    forcedText: "A method does not declare what it throws.",
    docs: [{ label: "C# fundamentals: Exceptions and exception handling", href: "https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/exceptions/" }],
  },
  {
    id: "python", language: "Python", expected: "exceptions", defects: "exceptions", forced: "no",
    forcedText: "A function does not declare what it raises.",
    docs: [{ label: "The Python Tutorial: Errors and Exceptions", href: "https://docs.python.org/3/tutorial/errors.html" }],
  },
  {
    id: "typescript", language: "TypeScript", expected: "exceptions and rejected promises", defects: "exceptions and rejected promises", forced: "no",
    forcedText: "Anything can be thrown, so a `catch` variable has type `unknown`.",
    docs: [{ label: "TSConfig reference: useUnknownInCatchVariables", href: "https://www.typescriptlang.org/tsconfig/#useUnknownInCatchVariables" }],
  },
  {
    id: "effect", language: "TypeScript with Effect (a library)", expected: "the `E` in `Effect<A, E>`", defects: "defects: `Effect.die`, or a throw inside `Effect.sync`", forced: "yes",
    forcedText: "Wherever a type states the `E` it allows, an error left unhandled is a type error.",
    docs: [{ label: "Effect documentation: Two Types of Errors", href: "https://effect.website/docs/error-management/two-error-types/" }],
  },
]
