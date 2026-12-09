# Foundations of Quality Software

A workshop on quality software when agents write much of the code. Effect Days 2026, Livorno. John De Goes takes the morning, 09:15 to 12:30. Max Brown takes the afternoon, 13:30 to 16:40. John and Max open the day together at 09:00 and close it together at 16:40.

## Start here

The workshop's website is at https://degoes.net/foundations-of-quality-software-2026/. It teaches each technique, and each exercise has its own page with everything you need to do it. You can download this folder from its Download button, or clone https://github.com/jdegoes/foundations-of-quality-software-2026. The website calls this folder the workshop folder. From the ZIP it is called `foundations-of-quality-software`; a clone is called `foundations-of-quality-software-2026`. Every command on the website starts here.

You need Node 24.12 or later, pnpm and git (the evals exercise uses `git apply`). In this folder:

```
pnpm install
pnpm site
```

`pnpm site` serves the same website offline, at http://localhost:4321/.

Every exercise lives in its own folder. Inside one:

- `pnpm start` shows what is wrong.
- `pnpm check` is red until you have fixed it. It never changes your code.

The exercises use Effect 4.2.0 and TypeScript 7.0.2. If you learned Effect 3, or none, [effect-4.md](effect-4.md) lists the names the exercises use.

## The morning

| | Technique | Folder | Exercise page |
| --- | --- | --- | --- |
| 00 | Type safety | `00-type-safety/` | https://degoes.net/foundations-of-quality-software-2026/00-type-safety/exercise/ |
| 01 | Typed errors | `01-typed-errors/` | https://degoes.net/foundations-of-quality-software-2026/01-typed-errors/exercise/ |
| 02 | Linting | `02-linting/` | https://degoes.net/foundations-of-quality-software-2026/02-linting/exercise/ |
| 03 | Standard testing | `03-standard-testing/` | https://degoes.net/foundations-of-quality-software-2026/03-standard-testing/exercise/ |
| 04 | Mutation testing | `04-mutation-testing/` | https://degoes.net/foundations-of-quality-software-2026/04-mutation-testing/exercise/ |
| 05 | Property tests | `05-property-tests/` | https://degoes.net/foundations-of-quality-software-2026/05-property-tests/exercise/ |
| 06 | Adversarial testing | `06-adversarial-testing/` | https://degoes.net/foundations-of-quality-software-2026/06-adversarial-testing/exercise/ |
| 07 | Evals | `07-evals/` | https://degoes.net/foundations-of-quality-software-2026/07-evals/exercise/ |
| 08 | State machines | `08-state-machines/` | https://degoes.net/foundations-of-quality-software-2026/08-state-machines/exercise/ |
| 09 | A live report | `09-live-report/` | https://degoes.net/foundations-of-quality-software-2026/09-live-report/exercise/ |
| 10 | Observability | `10-observability/` | https://degoes.net/foundations-of-quality-software-2026/10-observability/exercise/ |

`pnpm trial <name>` puts the same questions to a full copy of the polling server. See [trials/README.md](trials/README.md).

## The afternoon

Max Brown. Theme: an Effect environment with guardrails, so an agent builds a robust system by default. One multi-step service runs through the whole afternoon, the Timed Poll. A facilitator starts a poll with a time limit. The service activates it, waits, closes it, snapshots the results, and delivers them, retrying if delivery fails. The new work is the timer, the sink, and then making that sequence durable.

- **Session 3, 13:30 to 15:00. An agent-ready environment.** Why automated checks beat markdown rules; designing the seams; implementing the timer and a sink; spans, domain attributes, logs and metrics an agent can query; using that telemetry to diagnose a runtime bug, which also exposes the durability flaw.
- **Break, 15:00 to 15:15.**
- **Session 4, 15:15 to 16:40. Durability by default.** The same service as a `Workflow` of `Activity`s, tested in-process; swapping the in-memory engine for Effect Cluster without changing the workflow; a Monday-morning checklist that ties the day together.

The afternoon's app, slides and session plan are in the [Effect Days 2026 workshop repository](https://github.com/Effect-TS/effect-days-2026-workshop):

| Piece | Where |
| --- | --- |
| The session plan, with timings and objectives | [`docs/workshop/afternoon-session.md`](https://github.com/Effect-TS/effect-days-2026-workshop/blob/a1f11d10f0b24fddb50add62456f5939763b76bc/docs/workshop/afternoon-session.md) |
| The Timed Poll | [`docs/workshop/timed-poll.md`](https://github.com/Effect-TS/effect-days-2026-workshop/blob/a1f11d10f0b24fddb50add62456f5939763b76bc/docs/workshop/timed-poll.md) |
| Demo and exercise branches | [`docs/workshop/branches.md`](https://github.com/Effect-TS/effect-days-2026-workshop/blob/a1f11d10f0b24fddb50add62456f5939763b76bc/docs/workshop/branches.md) |
| The polling app | [`apps/workshop`](https://github.com/Effect-TS/effect-days-2026-workshop/tree/a1f11d10f0b24fddb50add62456f5939763b76bc/apps/workshop) |
| The afternoon's slides | [`apps/slides`](https://github.com/Effect-TS/effect-days-2026-workshop/tree/a1f11d10f0b24fddb50add62456f5939763b76bc/apps/slides) |
