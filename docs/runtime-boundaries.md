# Runtime Boundaries

Last updated: 2026-03-28

## Purpose
This document defines the dependency direction and ownership rules introduced by Phase 2. It exists to stop new work from flowing back into coordinator-style or scene-style dumping grounds.

## Direction Rules
1. UI reads prepared props and emits user intent only.
2. `useAppCoordinator` composes modules; it does not absorb new domain logic.
3. `src/app/coordinator/*` owns coordinator-local slices:
   - `useAppBootstrap`: state/refs/bootstrap wiring
   - `useRuntimePreferences`: runtime policy and mobile/environment decisions
   - `useSceneEventHandlers`: scene callback reactions
   - `useDerivedAppViewModel`: derived props and snapshot shaping
4. Domain hooks and domain modules own behavior.
5. Ball/scene adapters translate between layers; they do not become new global owners.
6. Tests should assert public seams, not incidental internal ref structure.

## Dependency Policy
### UI
- May depend on prepared props, small UI helpers, and CSS.
- Must not import ball runtime hooks, coordinator internals, or test harnesses.

### Coordinator
- May depend on hooks, domain modules, and coordinator slice hooks.
- Must not grow new rendering logic or scene-specific imperative rules that belong in `src/ball/*`, `src/hooks/*`, or domain modules.

### Ball Runtime
- `useBallPhysicsRuntime` owns frame-step and possession/launch behavior.
- `useBallCommandAdapter` owns command translation and input-to-ball execution seams.
- `useBallRuleBridge` owns callback shaping and emission.
- `src/SoccerBallModel.jsx` stays a thin shell that binds them together.

### Tests
- `src/AppTestHarness.jsx` owns unit/integration mock setup.
- `e2e/matchFlowHarness.ts` owns Playwright helper setup.
- New tests go into the existing behavior folders, not back into one large file.

## Import Policy For Hot Files
### `src/app/useAppCoordinator.jsx`
- Allowed to import coordinator slice hooks, behavior hooks, domain modules, config, and test API wiring.
- Avoid new one-off helper lambdas when a stable slice hook can own the behavior.
- Avoid importing presentational UI except through the returned view model contract.

### `src/SoccerBallModel.jsx`
- Allowed to import GLTF/render helpers and the three ball runtime hooks.
- Avoid reintroducing command logic, frame-step logic, or callback shaping inline.

### `src/ball/useBallPhysicsRuntime.js`
- Avoid importing UI modules or landing/HUD concerns.
- Keep rule and replay knowledge at the edge through passed callbacks/props.

## Where New Code Goes
| Change type | Put it here |
|---|---|
| Landing/HUD layout or copy | `src/ui/*` |
| Top-level boot state or long-lived refs | `src/app/coordinator/useAppBootstrap.js` |
| Runtime/mobile/environment policy | `src/app/coordinator/useRuntimePreferences.js` |
| Scene callback reactions | `src/app/coordinator/useSceneEventHandlers.js` |
| Derived landing/HUD/scene props | `src/app/coordinator/useDerivedAppViewModel.js` |
| Match session / restart / replay behavior | `src/hooks/*` |
| Rules or restart classification | `src/match/*` or `src/hooks/useGameRules.js` |
| Ball motion / possession / release behavior | `src/ball/useBallPhysicsRuntime.js` |
| Ball command translation | `src/ball/useBallCommandAdapter.js` |
| Ball callback bridge shaping | `src/ball/useBallRuleBridge.js` |
| Shared unit/integration harness logic | `src/AppTestHarness.jsx` |
| Shared Playwright helper logic | `e2e/matchFlowHarness.ts` |

## Practical Guardrails
- Do not add new global state stores in the current runtime.
- Do not let UI components call `window.__SOCCER_TEST_API__`.
- Do not let the coordinator or ball shell grow business logic that already has a named owner.
- If a new feature does not clearly fit one of the rows above, update this file and the responsibility map before landing the feature.
