# Post-Phase-2 Backlog

## Priority Order
1. Protect the new runtime boundaries
2. Expand validation coverage
3. Remove confirmed legacy paths
4. Reopen feature work under documented ownership rules
5. Define release/deployment target

## P0: Boundary Enforcement
- Keep `docs/runtime-boundaries.md`, `docs/architecture.md`, `docs/responsibility-map.md`, and `SAFE_TO_EDIT.md` current.
- Do not add new domain logic to `src/App.jsx`, `src/app/AppRoot.jsx`, or `src/SoccerBallModel.jsx`.
- Do not let `src/app/useAppCoordinator.jsx` absorb behavior that already belongs in `src/app/coordinator/*`, `src/hooks/*`, or `src/ball/*`.
- Keep the grouped test layout intact.

Definition of done:
- docs match the current worktree
- new changes land in named owners instead of broad hot paths

## P1: Validation Coverage
- Expand `tsconfig.json` include coverage beyond the current narrow UI-only list.
- Keep PR CI at lint, typecheck, unit, build, and desktop smoke.
- Keep the mainline full Playwright matrix stable.
- Track any real flaky test and quarantine only with an explicit note in `docs/status.md`.

## P2: Legacy Cleanup
- Confirm delete/archive plan for `src/hooks/useOpponentAI.js`.
- Confirm whether `src/logo.svg` is still dead.
- Continue treating `build/` as legacy output only.

## P3: Feature Reopen Rules
- New feature work should land through the nearest named owner:
  - coordinator slice hooks for assembly concerns
  - behavior hooks for match/session/replay/input concerns
  - `src/ball/*` for ball runtime concerns
  - UI components for presentation only
- If a feature does not clearly fit an owner, update `docs/runtime-boundaries.md` before landing it.

## P4: Release Safety
- Pick a real deployment target before adding CD.
- Add a deploy/runbook doc once hosting, artifact contract, and environment strategy are defined.
- Keep `dist/` as the canonical build artifact.
