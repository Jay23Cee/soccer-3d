# ADR-0001: Stabilization Baseline

## Status
Accepted

## Date
2026-03-28

## Problem
The repository had useful code and tests, but its ownership model was easy to misread:

- `src/App.jsx` used to be described as the oversized orchestration file even though it is now thin
- the real coordinator hotspot had moved to `src/app/useAppCoordinator.jsx`
- there was no explicit safety guide for hot files
- CI guardrails were local-only even though the repo already had lint, typecheck, unit, build, and Playwright commands

Without a shared baseline, new work would keep drifting into whatever file looked convenient.

## Decision
Treat the **current worktree** as the canonical architecture source and establish a stabilization baseline with:

- operator-style root documentation
- a responsibility map
- a change-safety guide
- ADRs for boundary decisions
- GitHub Actions PR smoke CI and full mainline E2E

Boundary rules adopted by this ADR:

1. `src/App.jsx` stays a thin wrapper.
2. `src/app/AppRoot.jsx` stays a composition shell.
3. `src/app/useAppCoordinator.jsx` is the current orchestration owner, but it should not absorb new domain logic.
4. Hooks coordinate behavior.
5. Domain modules own rules and side effects.
6. Shared UI stays as dumb as practical.
7. `window.__SOCCER_TEST_API__` is a gated E2E/testing surface, not a production interface.

## Why
This gives the repo a stable map before more feature work lands. It reduces accidental architectural drift and makes review safer because the high-risk files are named explicitly.

## Tradeoffs
- More docs must be maintained
- CI gets slower than local-only validation
- The coordinator is still large in the short term because this ADR documents the split before it performs the split

## Consequences
- Future refactors should target `src/app/useAppCoordinator.jsx` and `src/SoccerBallModel.jsx` first
- PRs are expected to respect the smoke-test contract
- Docs that still describe `src/App.jsx` as the oversized coordinator are considered stale
