# Soccer 3D Status

Last updated: 2026-03-28

## Current State
Phase 2 is implemented in the current worktree. The coordinator hotspot and ball runtime hotspot have both been decomposed, and the oversized unit/E2E suites have been regrouped by behavior area.

## Operating Facts
| Area | Current fact | Evidence |
|---|---|---|
| App boot | `index.html -> src/main.jsx -> src/App.jsx -> src/app/AppRoot.jsx -> src/app/useAppCoordinator.jsx` | entry files |
| Coordinator assembly | `useAppCoordinator` now composes `useAppBootstrap`, `useRuntimePreferences`, `useSceneEventHandlers`, and `useDerivedAppViewModel` | `src/app/useAppCoordinator.jsx`, `src/app/coordinator/*` |
| Ball runtime | `src/SoccerBallModel.jsx` is thin; `src/ball/*` now owns physics, command translation, and callback bridging | `src/SoccerBallModel.jsx`, `src/ball/*` |
| Persistence | Client-only, in-memory runtime state, static assets under `public/` | repo-wide inspection |
| Test harness | `window.__SOCCER_TEST_API__` is still gated behind config + `window.__SOCCER_E2E__` | `src/app/useSoccerTestApi.js`, `e2e/matchFlowHarness.ts` |
| Unit test layout | Behavior-grouped unit suites live under `src/tests/*` | `src/tests/*` |
| E2E layout | Behavior-grouped Playwright suites live under `e2e/smoke`, `e2e/match-flow`, `e2e/mobile-shell`, and `e2e/replay` | `e2e/*` |
| CI target | GitHub Actions remains the first CI target | `.github/workflows/*` |

## Validation Status
These checks have been run successfully against the current worktree during Phase 2 implementation:

- targeted ESLint on runtime split files
- targeted ESLint on grouped unit-test files
- `npm run lint`
- `npm run typecheck`
- `npm run test:ci`
- `npm run build`
- `npx vitest run src/tests/app-flow/app-flow.test.jsx src/tests/player-controls/player-controls.test.jsx src/tests/camera/camera.test.jsx src/tests/ball-runtime/ball-runtime.test.jsx src/tests/match-session/match-session.test.jsx`
- `npx playwright test e2e/smoke/smoke.spec.ts --project=desktop-chromium --grep @smoke`
- `npx playwright test --project=desktop-chromium --grep @smoke`

## Highest-Risk Files
- `src/app/useAppCoordinator.jsx`
- `src/app/coordinator/useAppBootstrap.js`
- `src/app/coordinator/useSceneEventHandlers.js`
- `src/hooks/useMatchSession.js`
- `src/hooks/usePlayerControls.js`
- `src/ball/useBallPhysicsRuntime.js`
- `src/ball/useBallCommandAdapter.js`
- `src/camera/CameraDirector.jsx`
- `src/AppTestHarness.jsx`
- `e2e/matchFlowHarness.ts`

## Runtime Decomposition Deliverables Now Present
- Coordinator ownership split across `src/app/coordinator/*`
- Ball runtime ownership split across `src/ball/*`
- `docs/runtime-boundaries.md`
- Behavior-grouped unit suites under `src/tests/*`
- Behavior-grouped E2E suites under `e2e/*`

## Top Recurring Risks To Watch
- Coordinator assembly can still become a dumping ground if new domain logic bypasses the extracted seams.
- Ball physics and command translation are now easier to reason about, but `useBallPhysicsRuntime` remains the heaviest frame-step owner.
- `src/AppTestHarness.jsx` and `e2e/matchFlowHarness.ts` are shared test choke points; changes there should be intentional and validated broadly.
- Typecheck coverage still does not cover the entire runtime tree.

## Next Priorities
1. Keep new runtime-boundary rules enforced while feature work reopens.
2. Expand typecheck coverage beyond the current narrow include list.
3. Remove or archive legacy dead paths such as `src/hooks/useOpponentAI.js` once references are confirmed.
4. Decide deployment target and release runbook before adding CD automation.

## Historical Notes
- Older docs that describe `src/App.jsx` as the oversized coordinator are stale.
- Older docs that describe `src/App.test.jsx` or `e2e/match-flow.spec.ts` as the active grouped suites are stale.
- `build/` still exists on disk, but current scripts do not target it.
