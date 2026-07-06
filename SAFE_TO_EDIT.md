# Safe To Edit Guide

## How To Use This File
Use this for fast change-risk triage. If a file is not listed here, fall back to `docs/responsibility-map.md` and `docs/runtime-boundaries.md`.

Risk tiers:
1. `Tier 1`: safe UI-only changes
2. `Tier 2`: isolated state/domain modules
3. `Tier 3`: orchestration hot paths
4. `Tier 4`: change only with tests

## Tier 1: Safe UI-Only
- `src/ui/AppShell.jsx`
- `src/ui/LandingHero.jsx`
- `src/ui/LandingTitleScreen.jsx`
- `src/ui/HalftimeOverlay.jsx`
- `src/ui/ReplayWorldLabel.jsx`
- `src/ui/MatchHudChrome.jsx`
- `src/ui/DesktopMatchHud.jsx`
- `src/ui/MobileDebugOverlay.jsx`
- `src/ui/EndMatchFlow.jsx`

Discipline:
- keep them dumb
- do not move runtime rules or long-running effects into them

## Tier 2: Isolated State Or Domain Modules
- `src/app/useMobileTutorial.js`
- `src/app/useSoccerTestApi.js`
- `src/audio/startSting.js`
- `src/config/publicGameConfig.js`
- `src/config/runtimePublicGameConfig.js`
- `src/input/movementMapping.js`
- `src/input/playerCommands.js`
- `src/match/events.js`
- `src/match/teamDirections.js`
- `src/match/rules/rulesEngine.js`
- `src/replay/ReplayDirector.js`
- `src/runtime/runtimePolicy.js`
- `src/hooks/useMatchFlow.js`
- `src/hooks/useMatchEvents.js`
- `src/hooks/usePresentationFlow.js`
- `src/hooks/usePowerPlay.js`
- `src/hooks/useReplayFlow.js`
- `src/hooks/useReplayOrchestration.js`
- `src/hooks/useReplayPresentation.js`
- `src/hooks/useGoalkeeperAI.js`
- `src/hooks/useOutfieldAI.js`
- `src/app/coordinator/useRuntimePreferences.js`
- `src/app/coordinator/useDerivedAppViewModel.js`
- `src/ball/useBallRuleBridge.js`

Discipline:
- update the nearest test with the change
- avoid reaching upward into coordinator-owned state unless that seam already exists

## Tier 3: Orchestration Hot Paths
- `src/app/useAppCoordinator.jsx`
- `src/app/coordinator/useAppBootstrap.js`
- `src/app/coordinator/useSceneEventHandlers.js`
- `src/SoccerBallModel.jsx`
- `src/ui/MatchScene.jsx`
- `src/hooks/useMatchSession.js`
- `src/hooks/usePlayerControls.js`
- `src/hooks/useMobileControls.js`
- `src/hooks/useGameRules.js`
- `src/hooks/useRestartFlow.js`
- `src/hooks/useTeamState.js`
- `src/hooks/useMatchRuntimeEffects.js`
- `src/ai/outfieldController.js`
- `src/camera/CameraDirector.jsx`

Discipline:
- understand upstream and downstream callers first
- prefer extracting a smaller helper or hook over widening responsibilities
- update unit tests and the nearest grouped integration suite

## Tier 4: Change Only With Tests
- `src/ball/useBallPhysicsRuntime.js`
- `src/ball/useBallCommandAdapter.js`
- `src/GoalNet.jsx`
- `src/SoccerField.jsx`
- `src/SoccerPlayer.jsx`
- `src/AppTestHarness.jsx`
- `src/tests/app-flow/app-flow.test.jsx`
- `src/tests/match-session/match-session.test.jsx`
- `src/tests/player-controls/player-controls.test.jsx`
- `src/tests/camera/camera.test.jsx`
- `src/tests/ball-runtime/ball-runtime.test.jsx`
- `e2e/matchFlowHarness.ts`
- `e2e/smoke/smoke.spec.ts`
- `e2e/match-flow/match-flow.spec.ts`
- `e2e/mobile-shell/mobile-shell.spec.ts`
- `e2e/replay/replay.spec.ts`
- `playwright.config.mjs`
- `vite.config.js`
- `package.json`
- `tsconfig.json`
- `.github/workflows/ci.yml`
- `.github/workflows/e2e-full.yml`

Required checks after edits here:
- `npm run lint`
- `npm run typecheck`
- `npm run test:ci`
- `npm run build`
- `npx playwright test --project=desktop-chromium --grep @smoke`

## Initial Delete / Archive Candidates
- `src/hooks/useOpponentAI.js`
- `src/logo.svg`
- `build/` as a current-output concept

Do not delete them blindly. Confirm references first.
