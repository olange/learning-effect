# Trials

The exercises are small enough to read, so a careful reader often catches their bugs by reading. These trials put the same questions to a real codebase, the Effect Days polling server, where reading has to keep up with thousands of lines.

Run these commands from the workshop folder, the folder that contains this `trials/` folder (`foundations-of-quality-software` from the ZIP, or `foundations-of-quality-software-2026` if you cloned it):

```
pnpm trial <types|errors|lint|properties|testing>           # a copy of the server with bugs planted in it
pnpm trial <types|errors|lint|properties|testing> --check   # the technique, run on the same bugs
pnpm trial evals                                            # a ticket, and two copies of the server: one with an eval, one without
pnpm trial evals --grade <folder>                           # grade an agent's attempt with tests it never saw
```

Put your agent to work on the copy first, in a fresh session, and write down what it reports, how long it took and what it cost. Only then run `--check`: once you have seen its output, you cannot unsee it. Try the agent more than once if you can, to see whether it finds the same things each time.

`--check` reports what the technique flags, not an answer key. A planted bug can show up in more than one line, and you judge for yourself which of your agent's findings are real.

The copies go in your system's temporary folder, away from this workshop, so that an agent working in one cannot wander into the planted trees or the hidden tests. Each command prints where its copy is.

An agent's review of a copy takes one long session. The evals trial takes two or more, one per copy and per try. Plan for that, after the morning or in place of an exercise you already know.
