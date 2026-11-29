# Error Explainer

**Live:** https://error-explainer.vercel.app

> **Status (29 Nov 2026):** the experiment went live at 15:06 IST, right after the persona predictions were committed, and is still collecting ratings. Flagsmith names a winner only after 50 developers per version (we read that floor in its source code), so until then every group shows its real counts and a clearly labelled *preliminary* number, never a winner. The experiments run in the Flagsmith **Development** environment.

**Can AI predict what developers want?**

A developer pastes an error and AI helps fix it. Flagsmith Experimentation decides *how* it helps:

| Version | What the AI does |
|---|---|
| **Just the fix** (control) | Gives the corrected code straight away |
| **Explain why** (`explain_why`) | Explains what caused the error, then gives the fix |

**The twist:** before any ratings came in, three AI personas (a junior developer, a senior developer in a hurry and a student) predicted which version their group would prefer. Those predictions are committed to this repo, with timestamps, before the app was shared. Then real developers decide. An AI agent ships each group's winner, but only after a person approves.

Built for **Toggle Wars**, the Flagsmith Experimentation Hackathon: **Track 01** (A/B test) and **Track 02** ("Ship the winner" agent). Solo entry by **Debaleena Chakraborty**.

---

## The experiment, pre-registered

Written down before any ratings (see [`PREDICTIONS.md`](PREDICTIONS.md) and [`src/lib/preregistration.ts`](src/lib/preregistration.ts); the git history is the timestamp):

- **Hypothesis:** juniors are helped more by explanations; seniors by the fix.
- **Unit:** one developer (one Flagsmith identity per browser per user type, so a person keeps the same version for every error they rate).
- **Main metric:** "This solved it" (`error_solved`, occurrence per developer). "I understand why now" (`understood_why`) is reported separately and never picks a winner.
- **Decision rule:** a version wins a group only when Flagsmith's chance to win is **≥ 95%** (or ≤ 5%, meaning the other version wins). Anything in between is "too close to call".
- **Sample floor:** Flagsmith withholds a verdict until each version has 50 developers and 5 conversions. Below that, the reveal shows Flagsmith's own counts and a clearly labelled *preliminary* number, and never names a winner.
- **No simulated data.** Persona predictions are predictions only; every rating in the results is a real developer's click.

## How Flagsmith is used

```
 browser ──► /api/explain ──► Flagsmith SDK  getExperimentFlag(help_style_<type>, identity, {user_type})
                 │                 │  └─ records the exposure, returns the variant
                 │                 └─ flag VALUE = the prompt text for that version
                 └─► AI model (system prompt = flag value)

 "This solved it" ─► /api/feedback ─► trackEvent("error_solved", { identifier })
 "I understand why" ───────────────► trackEvent("understood_why", { identifier })

 Flagsmith Experimentation ─► chance to win per experiment ─► Reveal + agent
```

- **One multivariate flag per user type** (`help_style_junior`, `help_style_senior`, `help_style_student`) and **one experiment per flag**, each targeted at a segment `user_type = <type>`. Flagsmith allows a flag in only one running experiment, and per-group experiments mean Flagsmith itself computes the chance to win *per user type*, which is exactly what the hypothesis is about.
- **The prompts live in the flags.** Control's value is the "Just the fix" prompt; the `explain_why` variant's value is the "Explain why" prompt. Changing the copy in Flagsmith changes the app with no deploy.
- **Server-side SDK** (`@flagsmith/nodejs` 9.5, `enableEvents: true`). Events are flushed after each response (`after()`), so a serverless instance never drops them.
- **Identities** are random `ee_<uuid>` values in an httpOnly cookie. No personal data goes to Flagsmith.

### Flagsmith issues we hit and how we handled them

| Issue | Problem | What the code does |
|---|---|---|
| [#9177](https://github.com/Flagsmith/flagsmith/issues/9177) | A draft experiment already serves variants if its rollout is above 0% | `agent setup` creates every experiment at **0%**; `agent start` starts it, then raises to 100% |
| [#9157](https://github.com/Flagsmith/flagsmith/issues/9157) | A split change through the API can report success without applying | `agent start` reads the rollout back and reports a mismatch |
| [#9154](https://github.com/Flagsmith/flagsmith/issues/9154) | Creating variants inline drops their keys, so exposures are never counted | Variants are created through the `mv-options` endpoint, and the key is re-read and verified |
| [#9133](https://github.com/Flagsmith/flagsmith/issues/9133) | The results banner declares a winner at any probability | We apply our own pre-registered 95% rule everywhere |
| [#9164](https://github.com/Flagsmith/flagsmith/issues/9164) | The split can still change mid-experiment | Nothing in the app or agent touches a running split |

## Track 02: the "Ship the winner" agent

```bash
pnpm agent setup ["one-sentence hypothesis"]   # plan the whole experiment, create it after approval
pnpm agent start                               # start each experiment (approval per group)
pnpm agent status                              # one screen: every group's numbers
pnpm agent brief                               # daily plain-English briefing -> briefings/<date>.md
pnpm agent ship                                # ship each group's winner (approval per group)
```

1. **Sets up the experiment from one sentence.** The model turns the hypothesis into a per-group expectation (which version should win, and in which direction). Code then turns that into an exact plan: 3 segments, 2 metrics, 3 flags with keyed variants, and 3 experiments. It prints the plan and creates it only when a person types `yes`. Re-running it is safe: existing pieces are reused.
2. **Writes a daily briefing.** It refreshes Flagsmith's results, computes the numbers table in code, and has the model write the prose around those numbers. The model is told never to invent or re-round a number, and never to call a preliminary number a result.
3. **Ships the winner per group.** When a group clears the 95% rule, it explains why, using numbers computed from Flagsmith's results (each version's solve rate and the chance to win), asks for approval, then completes the experiment in Flagsmith with that version as the rollout decision, so every developer in that group gets it. It then re-reads the experiment to confirm. Groups that are too close to call or still collecting are reported and left running.

**A person approves every change.** There is no `--yes` flag. Without an interactive terminal the agent changes nothing. Every decision (approved, rejected or skipped) is appended to `agent-log.jsonl` with who made it. The same suggestions appear on the web **Ship** screen, where only the presenter can approve; the server recomputes the suggestion from fresh Flagsmith results rather than trusting the browser.

**Why the REST API, not the MCP server:** the Flagsmith MCP server can read results but cannot start or complete experiments ([#9158](https://github.com/Flagsmith/flagsmith/issues/9158)), and its update tool fails ([#9136](https://github.com/Flagsmith/flagsmith/issues/9136)). The agent uses the Admin REST API for the whole lifecycle: segments, `mv-options`, `experiment-metrics`, `experiments`, `start`, `rollout`, `results/refresh`, `results` and `complete`. The endpoints were taken from the Flagsmith source.

## The app

| Screen | Who sees it | What it shows |
|---|---|---|
| **Start / Answer** | Everyone | Pick your type, paste an error (or try a sample), get an answer, rate it |
| **Predictions** | Everyone; picks sealed until ratings close | The three personas' predictions and the commit time that proves they came first |
| **Reveal** | After ratings close (or presenter) | Per group: solve rates, Flagsmith's chance to win against the 95% line, verdict, persona right or wrong |
| **Ship** | After ratings close; approve = presenter | The agent's suggestion per group, with Approve |
| **Takeaway** | After ratings close (or presenter) | How many groups the personas called right |

Raters never see which version they got or what the personas predicted, so neither can sway a rating. Pasted text is checked for secrets in the browser and again on the server, and never sent to the model if one is found.

## Simulation (clearly labelled, kept apart from the real data)

No real group can reach Flagsmith's 50-per-version floor before the deadline, so the full pipeline (Flagsmith verdict → 95% rule → agent proposal → human approval → Flagsmith ships) is also shown with **simulated raters**:

- They live in a **separate Flagsmith environment** ("Simulation"). Experiments, metrics, events and results there never mix with the live one. Only the flag and segment definitions are shared, because those belong to the project.
- `pnpm simulate` sends 140 simulated raters per group. Each one clicks "This solved it" with a **fixed probability we chose** (listed at the top of [`scripts/simulate.ts`](scripts/simulate.ts)), so the outcome is set by our inputs. It says nothing about real developers. Identities are named `sim_<type>_<n>` and carry the trait `simulated=true`.
- The agent runs against it with `--sim` (`pnpm agent status --sim`, `pnpm agent ship --sim`).
- The screens are at `/simulation/reveal`, `/simulation/ship` and `/simulation/takeaway`. Every one shows a **Simulation** banner, and they're gated like the real reveal, because they show the persona predictions.

Simulated results (Flagsmith's own computation, 420 simulated raters): juniors **Explain why wins** (99.5% chance), seniors **too close to call** (93.1% for Just the fix, under the 95% bar even with a built-in gap), students **too close to call** (82.5%).

## Run it

Requirements: Node 22+, pnpm, a free [Flagsmith Cloud](https://app.flagsmith.com) account (Experimentation is included), and an AI Gateway key.

```bash
pnpm install
cp .env.example .env.local      # fill in the keys (see comments in the file)

pnpm agent setup                # creates everything in Flagsmith after you approve
pnpm predict                    # persona predictions -> predictions.json + PREDICTIONS.md
git add predictions.json PREDICTIONS.md && git commit -m "Pre-register persona predictions" && git push
pnpm agent start                # starts the three experiments after you approve
pnpm dev                        # http://localhost:3000
```

Presenter mode: open `/presenter?key=<PRESENTER_KEY>` (shows the version tag on answers, unlocks the reveal and Ship approvals); `/presenter?off=1` turns it off. Set `REVEAL_OPEN=true` when ratings close.

Useful checks: `pnpm typecheck`, `pnpm build`, `pnpm agent status`.

## Project layout

```
src/app/            Next.js routes: screens, /api/explain, /api/feedback, /presenter
src/components/     Screens and UI pieces
src/lib/            Flagsmith SDK + Admin API clients, verdict maths, shipping logic, prompts, pre-registration
agent/              The ship-the-winner agent (CLI)
scripts/predict.ts  Persona predictions (run once, before sharing)
```

`src/lib/verdict.ts` ports Flagsmith's own `compare_to_control` (delta-method lift, normal chance to win), so the preliminary numbers use the same maths Flagsmith uses for the official ones.
