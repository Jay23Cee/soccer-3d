# Soccer 3D Runtime Architecture

Last updated: 2026-03-28

## Baseline Scope
- Canonical source: current worktree
- Runtime type: client-only React SPA
- Rendering: React 19, Vite, React Three Fiber, Drei
- Physics: `@react-three/cannon`
- Persistence: in-memory runtime state plus static assets under `public/`
- External systems in repo: none for API, DB, auth, deploy target, or background jobs

## Executive Summary
Soccer 3D now boots through a thin `App` wrapper, a thin `AppRoot`, and a coordinator that has been reduced to assembly. The top-level runtime still enters through [src/app/useAppCoordinator.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/useAppCoordinator.jsx), but its internal responsibilities are now split across:

- [src/app/coordinator/useAppBootstrap.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/coordinator/useAppBootstrap.js)
- [src/app/coordinator/useRuntimePreferences.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/coordinator/useRuntimePreferences.js)
- [src/app/coordinator/useSceneEventHandlers.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/coordinator/useSceneEventHandlers.js)
- [src/app/coordinator/useDerivedAppViewModel.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/coordinator/useDerivedAppViewModel.js)

The ball runtime has also been decomposed. [src/SoccerBallModel.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/SoccerBallModel.jsx) is now a thin scene shell over:

- [src/ball/useBallPhysicsRuntime.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/ball/useBallPhysicsRuntime.js)
- [src/ball/useBallCommandAdapter.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/ball/useBallCommandAdapter.js)
- [src/ball/useBallRuleBridge.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/ball/useBallRuleBridge.js)

The largest remaining risks are no longer “one giant file owns everything,” but “central seams still coordinate many modules.” The coordinator assembly hook, match session/reset flow, player controls, camera presentation, and ball physics runtime remain the hottest files to edit carefully.

## Canonical Startup Path
1. `index.html` defines `#root` and boot metadata.
2. `src/main.jsx` mounts React Strict Mode.
3. `src/App.jsx` returns `<AppRoot />`.
4. `src/app/AppRoot.jsx` calls `useAppCoordinator()`.
5. `useAppCoordinator()` assembles state, scene callbacks, runtime policy, and derived view models.
6. `AppRoot` renders `AppShell`, `LandingFlow`, `MatchHud`, `MatchScene`, and `EndMatchFlow`.

## Runtime Layers
| Layer | Primary files | Responsibility |
|---|---|---|
| Entry | `index.html`, `src/main.jsx`, `src/App.jsx` | Boot the SPA and mount React |
| Root composition | `src/app/AppRoot.jsx` | Render top-level shell branches from coordinator output |
| Coordinator assembly | `src/app/useAppCoordinator.jsx`, `src/app/coordinator/*` | Compose runtime state owners, callback bridges, preferences, and derived props |
| Scene assembly | `src/ui/MatchScene.jsx`, `src/SoccerBallModel.jsx`, `src/GoalNet.jsx`, `src/SoccerField.jsx`, `src/SoccerPlayer.jsx`, `src/camera/CameraDirector.jsx` | Mount the 3D runtime and high-frequency scene presentation |
| Ball runtime | `src/ball/*` | Own ball physics, command translation, and rule/replay callback seams |
| Behavior hooks | `src/hooks/*` | Match flow, resets, input, replay, AI, rules, and runtime effects |
| Domain modules | `src/ai/*`, `src/match/*`, `src/replay/*`, `src/runtime/*`, `src/input/*`, `src/audio/*` | Rules, controllers, replay buffering, runtime policy, input helpers, and audio |
| UI shell | `src/ui/*` | Landing, HUD, halftime, end-match, and options presentation |

## State Ownership
### Coordinator-owned top-level state
[src/app/coordinator/useAppBootstrap.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/coordinator/useAppBootstrap.js) owns the main React state and long-lived refs for:

- score, clock, half, intro state, restart state
- runtime policy, quality mode, reduced motion, mobile settings
- player state, keeper state, outfield AI state, replay state
- command refs, replay refs, ball reset refs, kickoff refs, bridge refs
- combo/power-play state and overlay/camera nudge state

### Coordinator-derived ownership slices
- `useRuntimePreferences`: runtime-policy normalization, camera restrictions, mobile policy, and interaction-mode derived flags
- `useSceneEventHandlers`: goal, kick, tackle, snapshot, halftime, full-time, and power-zone reaction callbacks
- `useDerivedAppViewModel`: landing/HUD/scene/end-match view models and test snapshot shape

### Focused behavior owners
- `useMatchSession`: reset/start/restart flow and staged scenarios
- `useRestartFlow`: kickoff, throw-in, goal kick, corner, offside, and keeper-punt staging
- `useGameRules`: offside and out-of-bounds decisions before ball commands land
- `usePlayerControls` / `useMobileControls`: input translation and command queueing
- `useReplayPresentation`: replay and highlight sequencing
- `useMatchEvents`: timeline, momentum, match event banners, and stat updates
- `useTeamState`: active player, possession, attack direction, and goal assignment

## Ball Runtime Ownership
### Thin shell
[src/SoccerBallModel.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/SoccerBallModel.jsx) now:

- loads the GLTF ball asset
- applies material/shadow setup
- binds the three ball runtime hooks together
- renders the ball mesh

### Runtime seams
- [src/ball/useBallPhysicsRuntime.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/ball/useBallPhysicsRuntime.js): Cannon body ownership, frame updates, possession-follow motion, release profiles, bounce handling, snapshots, and spatial claim logic
- [src/ball/useBallCommandAdapter.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/ball/useBallCommandAdapter.js): shot-charge bridge, keyboard command translation, tackle handling, and ball-action command application
- [src/ball/useBallRuleBridge.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/ball/useBallRuleBridge.js): possession, shot-charge, kick-release, tackle-resolution, shot-event, and snapshot callback seams

## Persistence And External Boundaries
- Match runtime state is not persisted.
- Replay history is buffered in memory via `ReplayDirector`.
- Static assets load from `public/`.
- There is no API client, backend, database, auth boundary, or deployment target in the repo.
- `dist/` is the current build artifact; `build/` is legacy output only.

## Test-Only Browser Interface
`window.__SOCCER_TEST_API__` remains a gated E2E surface, not product runtime API.

Exposure rules:
1. `PUBLIC_GAME_CONFIG.features.enableE2ETestApi` must be enabled
2. `window.__SOCCER_E2E__ === true`

Owner: [src/app/useSoccerTestApi.js](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/app/useSoccerTestApi.js)

## Hot Files Vs Passive Files
### Hot and dangerous
- `src/app/useAppCoordinator.jsx`
- `src/app/coordinator/useAppBootstrap.js`
- `src/app/coordinator/useSceneEventHandlers.js`
- `src/hooks/useMatchSession.js`
- `src/hooks/usePlayerControls.js`
- `src/ball/useBallPhysicsRuntime.js`
- `src/ball/useBallCommandAdapter.js`
- `src/camera/CameraDirector.jsx`

### Important but mostly compositional/passive
- `src/App.jsx`
- `src/app/AppRoot.jsx`
- `src/app/coordinator/useRuntimePreferences.js`
- `src/app/coordinator/useDerivedAppViewModel.js`
- `src/SoccerBallModel.jsx`
- `src/ui/AppShell.jsx`

## Diagram 1: System Context
```mermaid
flowchart LR
  User[Player / QA]
  Browser[Browser SPA]
  Entry[index.html + src/main.jsx]
  Root[src/App.jsx + src/app/AppRoot.jsx]
  Coord[src/app/useAppCoordinator.jsx]
  CoordSlices[src/app/coordinator/*]
  UI[src/ui/*]
  Scene[src/ui/MatchScene.jsx]
  BallShell[src/SoccerBallModel.jsx]
  BallRuntime[src/ball/*]
  Domain[src/hooks/* + src/ai/* + src/match/* + src/replay/*]
  Assets[public/*]
  TestApi[window.__SOCCER_TEST_API__]
  NoBackend[[No API / DB / Auth / Deploy target]]

  User --> Browser --> Entry --> Root --> Coord
  Coord --> CoordSlices
  Coord --> UI
  Coord --> Scene --> BallShell --> BallRuntime
  Coord --> Domain
  Scene --> Assets
  Browser -. gated E2E only .-> TestApi
  Coord -. no network persistence .-> NoBackend
```

## Diagram 2: Startup Flow
```mermaid
flowchart TD
  A[index.html] --> B[src/main.jsx]
  B --> C[src/App.jsx]
  C --> D[src/app/AppRoot.jsx]
  D --> E[src/app/useAppCoordinator.jsx]
  E --> F[src/app/coordinator/useAppBootstrap.js]
  E --> G[src/app/coordinator/useRuntimePreferences.js]
  E --> H[src/app/coordinator/useSceneEventHandlers.js]
  E --> I[src/app/coordinator/useDerivedAppViewModel.js]
  I --> J[src/ui/AppShell.jsx]
  I --> K[src/ui/LandingFlow.jsx]
  I --> L[src/ui/MatchHud.jsx]
  I --> M[src/ui/MatchScene.jsx]
  I --> N[src/ui/EndMatchFlow.jsx]
```

## Diagram 3: User Interaction Flow
```mermaid
flowchart LR
  A[User input] --> B[Landing UI / desktop keys / mobile controls]
  B --> C[usePlayerControls / useMobileControls / landing handlers]
  C --> D[useGameRules / useRestartFlow / scene callbacks]
  D --> E[src/ball/useBallCommandAdapter.js]
  E --> F[src/ball/useBallPhysicsRuntime.js]
  F --> G[src/ball/useBallRuleBridge.js]
  G --> H[src/app/coordinator/useSceneEventHandlers.js]
  H --> I[src/app/coordinator/useDerivedAppViewModel.js]
  I --> J[HUD / scene re-render]
```

## Diagram 4: State Ownership Flow
```mermaid
flowchart TD
  A[useAppCoordinator] --> B[useAppBootstrap]
  A --> C[useRuntimePreferences]
  A --> D[useSceneEventHandlers]
  A --> E[useDerivedAppViewModel]
  B --> F[match/session refs]
  B --> G[player / keeper / AI state]
  B --> H[replay / command / runtime policy state]
  A --> I[useMatchSession]
  A --> J[useRestartFlow]
  A --> K[useMatchEvents]
  A --> L[useTeamState]
  A --> M[useReplayPresentation]
```

## Diagram 5: Responsibility / Dependency Flow
```mermaid
flowchart TD
  AppRoot[src/app/AppRoot.jsx] --> Coord[src/app/useAppCoordinator.jsx]
  Coord --> Boot[src/app/coordinator/useAppBootstrap.js]
  Coord --> Prefs[src/app/coordinator/useRuntimePreferences.js]
  Coord --> SceneHandlers[src/app/coordinator/useSceneEventHandlers.js]
  Coord --> ViewModel[src/app/coordinator/useDerivedAppViewModel.js]

  Coord --> Session[useMatchSession]
  Coord --> Rules[useGameRules]
  Coord --> Team[useTeamState]
  Coord --> Replay[useReplayPresentation]
  Coord --> PlayerInput[usePlayerControls]
  Coord --> MobileInput[useMobileControls]

  ViewModel --> Hud[src/ui/MatchHud.jsx]
  ViewModel --> Landing[src/ui/LandingFlow.jsx]
  ViewModel --> Scene[src/ui/MatchScene.jsx]
  ViewModel --> End[src/ui/EndMatchFlow.jsx]

  Scene --> BallShell[src/SoccerBallModel.jsx]
  BallShell --> Physics[src/ball/useBallPhysicsRuntime.js]
  BallShell --> Commands[src/ball/useBallCommandAdapter.js]
  BallShell --> RuleBridge[src/ball/useBallRuleBridge.js]
```

## Runtime Narratives
### Startup to idle shell
1. `AppRoot` asks the coordinator for a full runtime view model.
2. `useAppBootstrap` creates the top-level state and refs.
3. `useRuntimePreferences` normalizes mobile/desktop constraints.
4. `useDerivedAppViewModel` assembles landing, HUD, scene, and shell props.
5. The landing branch renders until match start.

### Match start to in-play
1. Landing UI calls `handleLandingStartMatch`.
2. `useMatchSession` resets runtime state and starts intro flow.
3. `useRestartFlow` stages kickoff.
4. `MatchScene` mounts the ball, player, field, goal, and camera runtime.

### Scene command to state update
1. Desktop or mobile input queues a command.
2. `useBallCommandAdapter` translates the command into ball actions.
3. `useBallPhysicsRuntime` applies movement, possession, or release behavior.
4. `useBallRuleBridge` emits snapshots, possession changes, shot events, or tackle results.
5. `useSceneEventHandlers` updates top-level match state.
6. `useDerivedAppViewModel` reshapes state into UI props.

### Goal to replay to presentation
1. `GoalNet` reports a goal.
2. `useSceneEventHandlers` updates score and arms replay.
3. `ReplayDirector` buffers and plays the goal sequence.
4. Runtime preferences force replay/full-time camera modes when needed.
5. End-match presentation and archived highlight playback reuse the same replay path.

## Test Surface Layout
- Unit/integration harness: [src/AppTestHarness.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/AppTestHarness.jsx)
- Behavior-grouped unit suites:
  - [src/tests/app-flow/app-flow.test.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/tests/app-flow/app-flow.test.jsx)
  - [src/tests/match-session/match-session.test.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/tests/match-session/match-session.test.jsx)
  - [src/tests/player-controls/player-controls.test.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/tests/player-controls/player-controls.test.jsx)
  - [src/tests/camera/camera.test.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/tests/camera/camera.test.jsx)
  - [src/tests/ball-runtime/ball-runtime.test.jsx](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/src/tests/ball-runtime/ball-runtime.test.jsx)
- E2E harness: [e2e/matchFlowHarness.ts](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/e2e/matchFlowHarness.ts)
- Behavior-grouped E2E suites:
  - [e2e/smoke/smoke.spec.ts](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/e2e/smoke/smoke.spec.ts)
  - [e2e/match-flow/match-flow.spec.ts](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/e2e/match-flow/match-flow.spec.ts)
  - [e2e/mobile-shell/mobile-shell.spec.ts](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/e2e/mobile-shell/mobile-shell.spec.ts)
  - [e2e/replay/replay.spec.ts](C:/Users/jayce/Desktop/JC/Code/R3F/soccer-3d/e2e/replay/replay.spec.ts)

## Current Risk Register
- `useAppCoordinator` is smaller, but it still coordinates many hot hooks and remains a high-change surface.
- `useBallPhysicsRuntime` is now the primary high-risk ball owner because it contains frame-step and possession logic.
- `MatchScene` and `CameraDirector` remain high-frequency composition points.
- Typecheck coverage is still intentionally narrow and does not yet validate the full runtime tree.

## Supporting Docs
- `README.md`
- `docs/runtime-boundaries.md`
- `docs/responsibility-map.md`
- `SAFE_TO_EDIT.md`
