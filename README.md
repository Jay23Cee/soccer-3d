# Soccer 3D

## What This App Does
Soccer 3D is a browser-only 3D soccer prototype built with React, Vite, React Three Fiber, and Cannon physics. It runs entirely on the client and simulates match flow, player control, opponent AI, goalkeeper AI, restarts, replay playback, halftime/full-time presentation, and desktop/mobile HUD variants.

The canonical architecture source for this repo is the **current worktree**, not the last commit. The codebase is in the middle of a deliberate stabilization pass, so this README is written as an operator manual rather than a marketing landing page.

## Who It Is For
- Engineers adding gameplay, UI, or runtime infrastructure to the current client-only prototype
- Engineers debugging match flow, replay, restart, AI, or mobile input behavior
- Reviewers who need to know which files are safe to change and which files carry high orchestration risk

## Local Runbook
Install dependencies and run the dev server:

```bash
npm install
npm run dev
```

Open the app at the Vite dev URL shown in the terminal.

Primary validation commands:

```bash
npm run lint
npm run typecheck
npm run test:ci
npm run build
npm run e2e -- --list
```

Useful runtime variants:

```bash
npm run dev:e2e
npm run e2e
npm run e2e:headed
npm run preview
```

Public runtime config note:

- Override public startup defaults in `.env.local`.
- `VITE_DEFAULT_BALL_SCALE` controls the default ball size used on boot and in the setup slider.
- Restart the Vite dev server after changing env values so the new defaults are picked up.

## Startup Path
The real startup path is:

`index.html -> src/main.jsx -> src/App.jsx -> src/app/AppRoot.jsx -> src/app/useAppCoordinator.jsx -> src/app/coordinator/*`

From there the coordinator assembles the runtime shell:

- `src/ui/AppShell.jsx`
- `src/ui/LandingFlow.jsx`
- `src/ui/MatchHud.jsx`
- `src/ui/MatchScene.jsx`
- `src/ui/EndMatchFlow.jsx`

`src/App.jsx` is intentionally thin. The runtime assembly hotspot is [src/app/useAppCoordinator.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/useAppCoordinator.jsx), but its state/bootstrap, runtime-policy, scene-callback, and derived-view-model ownership now live in `src/app/coordinator/*`.

## High-Level Architecture
### Runtime layers
- Entry and shell: `index.html`, `src/main.jsx`, `src/App.jsx`, `src/app/AppRoot.jsx`
- Coordinator and view-model assembly: `src/app/useAppCoordinator.jsx`, `src/app/coordinator/*`
- Scene runtime: `src/ui/MatchScene.jsx`, `src/SoccerBallModel.jsx`, `src/SoccerField.jsx`, `src/GoalNet.jsx`, `src/SoccerPlayer.jsx`, `src/ball/*`
- UI shell and HUD: `src/ui/*`
- Behavior hooks: `src/hooks/*`
- Domain modules: `src/ai/*`, `src/match/*`, `src/replay/*`, `src/runtime/*`, `src/input/*`, `src/audio/*`
- Configuration: `src/config/*`

### State strategy
- Global runtime state is bootstrapped in [src/app/coordinator/useAppBootstrap.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/coordinator/useAppBootstrap.js) and assembled by [src/app/useAppCoordinator.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/useAppCoordinator.jsx).
- Focused hooks own behavior slices such as session reset, runtime effects, player controls, rules enforcement, replay flow, team state, and presentation flow.
- Scene callbacks now flow through `src/app/coordinator/useSceneEventHandlers.js`, while ball physics/commands are split across `src/ball/*`.

### Persistence strategy
- This repo is **client-only**.
- Match state is in-memory only.
- Static assets live under `public/`.
- There is no API layer, database, auth provider, or deployment config in the repo.
- `window.__SOCCER_TEST_API__` is a **test-only** browser interface gated by both `VITE_ENABLE_E2E_TEST_API` and `window.__SOCCER_E2E__ === true`.

## Folder Guide
### Root
- `README.md`: operator manual and onboarding entrypoint
- `package.json`: commands and dependency contract
- `vite.config.js`: Vite + Vitest config and generated manifest metadata
- `playwright.config.mjs`: Playwright projects and local web server orchestration
- `eslint.config.mjs`: lint policy
- `tsconfig.json`: JS/JSX typecheck boundary
- `.env.example`: public runtime config contract
- `.env.e2e` / `.env.test`: test-specific public config

### Application source
- `src/app/`: top-level composition, helper factories, coordinator slices, mobile tutorial state, test API
- `src/ball/`: ball physics runtime, command adapter, and callback bridge
- `src/hooks/`: orchestration and behavior hooks
- `src/ui/`: render-only or shell-heavy UI composition
- `src/config/`: gameplay and public runtime configuration
- `src/ai/`: outfield and goalkeeper decision logic
- `src/match/`: rules, events, restarts, direction helpers
- `src/replay/`: replay buffer and playback state
- `src/runtime/`: device/runtime policy detection
- `src/input/`: movement mapping and player command helpers
- `src/audio/`: landing sting audio helpers

### Assets and docs
- `public/`: static models, textures, icons, audio
- `docs/`: architecture baseline, responsibility map, status, backlog, ADRs
- `src/tests/`: behavior-grouped unit/integration suites
- `e2e/`: behavior-grouped Playwright suites plus shared harness helpers

## Key Runtime Flows
### Startup
1. Vite serves `index.html`.
2. `src/main.jsx` mounts React.
3. `src/App.jsx` renders `AppRoot`.
4. `AppRoot` calls `useAppCoordinator`.
5. The coordinator composes `useAppBootstrap`, `useRuntimePreferences`, `useSceneEventHandlers`, and `useDerivedAppViewModel`.
6. `MatchScene` mounts the 3D canvas, physics world, camera director, ball, field, players, and goals.

### User interaction
1. The user acts through landing UI, desktop keyboard input, or mobile touch controls.
2. Behavior hooks translate input into commands, state changes, or staged restarts.
3. `src/ball/useBallCommandAdapter.js` and `src/ball/useBallPhysicsRuntime.js` resolve possession, shots, passes, out-of-bounds, and ball snapshots.
4. `src/ball/useBallRuleBridge.js` and coordinator scene handlers update replay state, events, score, clock, HUD banners, and presentation state.
5. Derived props re-render the relevant HUD and scene branches.

### Replay and presentation
1. A goal or highlight-worthy moment is archived in `ReplayDirector`.
2. Replay state is advanced by `useReplayOrchestration` via `useReplayFlow`.
3. `CameraDirector` and `ReplayWorldLabel` switch presentation modes.
4. Halftime and full-time presentation layers temporarily override normal in-play shell behavior.

## Testing And CI/CD
### Local checks
- `npm run lint`
- `npm run typecheck`
- `npm run test:ci`
- `npm run build`
- `npx playwright test --project=desktop-chromium --grep @smoke`

### CI policy
- Pull requests: lint, typecheck, unit tests, build, and a desktop smoke Playwright slice
- `main` and manual dispatch: full multi-device Playwright matrix
- Playwright traces and HTML reports are uploaded on failure
- There is **no auto-deploy** in this repo yet because deployment target and release environment are not defined

### Smoke contract
Exactly five Playwright flows are tagged `@smoke`:

1. Landing boot
2. Control-target switch
3. Start match and skip intro
4. Compact mobile shell render
5. Goal-to-replay/full-time happy path

## Safe Feature Workflow
Use this order for new work:

1. Read `docs/architecture.md`, `docs/responsibility-map.md`, and `SAFE_TO_EDIT.md`.
2. Confirm whether the change belongs in UI, a behavior hook, a domain module, or config.
3. Avoid adding new global state until the existing state owner is clear.
4. Avoid putting new domain logic into `AppRoot` or `App.jsx`.
5. Prefer hooks for coordination and domain modules for side effects or rules.
6. Update or add tests before widening the coordinator surface.

Boundary rules for this repo:

- UI components should not call storage or test-only APIs directly.
- Shared UI should stay as dumb as possible.
- Hooks coordinate behavior.
- Domain modules own side effects and rules.
- `useAppCoordinator` should compose subsystems, not absorb new business rules.

## Safe Debug Workflow
When debugging:

1. Identify whether the bug is shell, input, scene, rules, replay, AI, or presentation.
2. Start from the highest-level owner:
   `useAppCoordinator` for assembly,
   `src/app/coordinator/*` for coordinator-local slices,
   `MatchScene` for scene wiring,
   `src/ball/*` for ball/physics/command callbacks,
   `useMatchSession` for resets,
   `usePlayerControls` or `useMobileControls` for input,
   `useGameRules` / `useRestartFlow` for restart logic,
   `ReplayDirector` / `useReplayFlow` for replay issues.
3. Reproduce with the smallest check first:
   unit test, coordinator test, then Playwright.
4. Only debug via `window.__SOCCER_TEST_API__` in E2E/test-enabled modes.

## Known Risks And Technical Debt
- [src/app/useAppCoordinator.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/useAppCoordinator.jsx) is materially smaller, but it is still the highest-change assembly seam.
- [src/ball/useBallPhysicsRuntime.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/ball/useBallPhysicsRuntime.js) is now the highest-risk ball-runtime owner.
- Shared test harness files [src/AppTestHarness.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/AppTestHarness.jsx) and [e2e/matchFlowHarness.ts](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/e2e/matchFlowHarness.ts) are central failure concentrators.
- `build/` is legacy output. Current scripts target `dist/`.
- Runtime telemetry is still in-memory only.
- Typecheck coverage is partial and intentionally narrow.
- `src/hooks/useOpponentAI.js` is legacy and not part of the active coordinator path.

## Refactor Priorities
1. Keep new coordinator and ball-runtime boundaries enforced as feature work reopens.
2. Expand typecheck coverage after the ownership boundaries settle.
3. Remove confirmed dead paths such as `src/hooks/useOpponentAI.js`.
4. Add deployment/runbook docs only after a real target environment exists.

## Additional Docs
- [Architecture](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/docs/architecture.md)
- [Responsibility Map](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/docs/responsibility-map.md)
- [Status](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/docs/status.md)
- [Backlog](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/docs/fix-plan.md)
- [Safe To Edit](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/SAFE_TO_EDIT.md)
- [ADRs](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/docs/adr/README.md)
