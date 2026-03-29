# Responsibility Map

## Row Schema
Each row uses the same contract:

- `Class`: entry, orchestration, feature, shared UI, state, service, utility, config, docs, test, asset, or dead weight
- `Purpose`: why the file exists
- `Inputs`: main runtime inputs, imported dependencies, or external contract
- `Outputs`: what it returns, renders, exposes, or configures
- `Key deps`: main upstream modules it relies on
- `Imported by`: primary callers or owners
- `Risk`: low, medium, high
- `Recommendation`: keep, split, merge, archive, delete

Generated artifacts:

- `dist/` is canonical build output
- `build/` is legacy output and should not be treated as current runtime source

## Root And Config Files
| File | Class | Purpose | Inputs | Outputs | Key deps | Imported by | Risk | Recommendation |
|---|---|---|---|---|---|---|---|---|
| `README.md` | docs | Operator manual and onboarding entrypoint | Current worktree facts | Human guidance | repo docs | Humans | Low | Keep current |
| `index.html` | entry | Vite HTML shell and metadata host | Vite transform, root div | Browser entry HTML | Vite, generated manifest metadata | Browser | Medium | Keep |
| `package.json` | config | Scripts and dependency contract | npm ecosystem | Run commands and package metadata | Vite, Vitest, Playwright, React | npm, CI | High | Keep; change with tests |
| `package-lock.json` | config | Lock dependency graph | `package.json` | Reproducible installs | npm | npm, CI | Medium | Keep |
| `vite.config.js` | config | Vite, Vitest, alias, manifest metadata | env, public config | Build/test behavior | Vite, `publicGameConfig` | Vite, Vitest | High | Keep; change with tests |
| `playwright.config.mjs` | config | Playwright project matrix and local server | project/device definitions | E2E execution policy | Playwright, npm scripts | Playwright, CI | High | Keep; change with tests |
| `eslint.config.mjs` | config | Lint rules and ignores | JS/JSX source files | ESLint policy | ESLint, globals | ESLint, CI | Medium | Keep |
| `tsconfig.json` | config | JS/JSX typecheck boundary | selected files | `tsc --noEmit` config | TypeScript | npm script, CI | Medium | Keep; widen later |
| `.env.example` | config | Public runtime env contract | desired defaults | example env file | `publicGameConfig` | Humans | Low | Keep |
| `.env.e2e` | config | E2E-specific public runtime toggles | E2E mode | deterministic E2E env | Vite mode loading | Playwright local server | Low | Keep |
| `.env.test` | config | test-specific public runtime toggles | test mode | local test env | Vite mode loading | test tooling | Low | Keep |

## Documentation Files
| File | Class | Purpose | Inputs | Outputs | Key deps | Imported by | Risk | Recommendation |
|---|---|---|---|---|---|---|---|---|
| `docs/architecture.md` | docs | System map and runtime flow baseline | current worktree | architecture reference | runtime files | Humans | Medium | Keep current |
| `docs/responsibility-map.md` | docs | File ownership, risk, and disposition map | current worktree | maintenance lookup table | repo inventory | Humans | Medium | Keep current |
| `SAFE_TO_EDIT.md` | docs | Fast change-risk guide | hot-file list | editing guardrails | responsibility map | Humans | Medium | Keep current |
| `docs/status.md` | docs | Current repo operating facts | validation results, architecture facts | status summary | README, docs | Humans | Low | Keep current |
| `docs/fix-plan.md` | docs | prioritized stabilization backlog | current debt and next refactors | action backlog | architecture baseline | Humans | Low | Keep current |
| `docs/ASSETS.md` | docs | static asset inventory | `public/` assets | asset notes | public assets | Humans | Low | Keep |
| `docs/code-review.md` | docs | historical review findings | prior audit | point-in-time review record | old repo state | Humans | Low | Archive mentally; do not treat as canonical |
| `docs/adr/README.md` | docs | ADR process guide | ADR policy | ADR index | ADR folder | Humans | Low | Keep |
| `docs/adr/ADR-0001-stabilization-baseline.md` | docs | boundary rules for stabilization | current worktree decision | recorded architecture decision | baseline docs | Humans | Medium | Keep |

## Public Assets
| File | Class | Purpose | Inputs | Outputs | Key deps | Imported by | Risk | Recommendation |
|---|---|---|---|---|---|---|---|---|
| `public/favicon.ico` | asset | browser favicon | none | icon asset | HTML metadata | `index.html`, generated manifest | Low | Keep |
| `public/logo192.png` | asset | PWA/apple icon | none | icon asset | Vite metadata plugin | `index.html`, generated manifest | Low | Keep |
| `public/logo512.png` | asset | large app icon | none | icon asset | Vite metadata plugin | generated manifest | Low | Keep |
| `public/robots.txt` | asset | crawler instructions | none | static text asset | browser/static hosting | URL only | Low | Keep |
| `public/goalnet.gltf` | asset | goal model scene graph | `public/scene.bin` | runtime 3D asset | GLTF loader | `src/GoalNet.jsx` | Medium | Keep |
| `public/scene.bin` | asset | binary mesh data for goal net | `public/goalnet.gltf` reference | runtime 3D asset | GLTF loader | `public/goalnet.gltf` | Medium | Keep |
| `public/ball/scene.gltf` | asset | soccer ball model scene graph | `public/ball/scene.bin`, textures | runtime 3D asset | GLTF loader | `src/SoccerBallModel.jsx` | Medium | Keep |
| `public/ball/scene.bin` | asset | binary mesh data for ball | `public/ball/scene.gltf` | runtime 3D asset | GLTF loader | `public/ball/scene.gltf` | Medium | Keep |
| `public/ball/textures/*` | asset | ball texture set | ball material references | runtime textures | GLTF material binding | `public/ball/scene.gltf` | Low | Keep |
| `public/Grass001_2K-JPG/*` | asset | field/grass texture set | material references | runtime textures | three/materials | `src/SoccerField.jsx` | Low | Keep |
| `public/audio/pitch-pulse-start-sting.mp3` | asset | landing sting audio file | audio helper | runtime audio | browser audio element | `src/audio/startSting.js` | Low | Keep |

## Entry, Shell, Scene, And Shared Runtime
| File | Class | Purpose | Inputs | Outputs | Key deps | Imported by | Risk | Recommendation |
|---|---|---|---|---|---|---|---|---|
| `src/main.jsx` | entry | mount React app | DOM `#root`, `App` | React root | `react-dom`, `src/App.jsx` | browser | Low | Keep |
| `src/App.jsx` | entry | thin app wrapper | `AppRoot` | root component | `src/app/AppRoot.jsx`, `App.css` | `src/main.jsx` | Low | Keep thin |
| `src/App.css` | shared UI | global visual styles | shell/UI class names | CSS | none | `src/App.jsx` | Medium | Keep; avoid logic assumptions |
| `src/index.css` | shared UI | global base CSS | browser root styles | CSS | none | `src/main.jsx` | Low | Keep |
| `src/setupTests.js` | test | Vitest setup | Vitest/jsdom env | test globals/setup | Testing Library | Vitest | Low | Keep |
| `src/logo.svg` | dead weight | legacy CRA-style logo asset | none | unused asset | none | none found | Low | Delete after confirmation |
| `src/app/AppRoot.jsx` | orchestration | render shell branches from coordinator | coordinator return object | app shell tree | `useAppCoordinator`, UI shell files | `src/App.jsx` | Medium | Keep |
| `src/app/useAppCoordinator.jsx` | orchestration | assembly hook that wires coordinator slices, behavior hooks, and final view models | coordinator slices, hooks, config, scene callbacks | landing/hud/scene/end props | nearly every runtime subsystem | `src/app/AppRoot.jsx` | High | Keep thin |
| `src/app/coordinator/useAppBootstrap.js` | state/orchestration | own top-level app state, refs, bootstrap wiring, and shared reset helpers | config, helper factories | state, refs, setters, bootstrap helpers | app helpers, config | `src/app/useAppCoordinator.jsx` | High | Keep; central state owner |
| `src/app/coordinator/useRuntimePreferences.js` | orchestration/state | normalize runtime policy, mobile restrictions, camera/control flags | runtime policy, game state, replay state | derived runtime preference flags and mobile setting callbacks | runtime policy, config | `src/app/useAppCoordinator.jsx` | Medium | Keep |
| `src/app/coordinator/useSceneEventHandlers.js` | orchestration/domain | own scene callback reactions for goals, halftime, full time, ball/tackle events, and power zones | scene callbacks, refs, setters, replay/restart handlers | callback handlers | match events, restart types, helpers | `src/app/useAppCoordinator.jsx` | High | Keep |
| `src/app/coordinator/useDerivedAppViewModel.js` | orchestration/view-model | shape landing, HUD, scene, end-match, shell props, and test snapshots | assembled runtime state and handlers | derived UI/test view models | MatchOptionsPanel, helpers | `src/app/useAppCoordinator.jsx` | Medium | Keep |
| `src/app/appHelpers.js` | utility | helper factory and shared app math/state helpers | config and raw values | derived objects, labels, initial states | config modules | coordinator and tests | Medium | Keep; consider sub-grouping later |
| `src/app/useMobileTutorial.js` | state | mobile tutorial persistence/visibility | runtime policy, match-start state | tutorial open/dismiss handlers | browser storage hooks/state | coordinator, tests | Low | Keep |
| `src/app/useSoccerTestApi.js` | service/test | expose gated browser E2E API | snapshot builder and callbacks | `window.__SOCCER_TEST_API__` | coordinator callbacks | coordinator, tests | Medium | Keep; keep gated |
| `src/SoccerField.jsx` | feature/scene | render field meshes, markings, power zone visuals | scene props, textures | field scene subtree | three, physics, config | `src/ui/MatchScene.jsx` | Medium | Keep |
| `src/SoccerBallModel.jsx` | feature/scene | thin scene shell that binds GLTF rendering to ball runtime hooks | scene props and callbacks | rendered ball mesh and bound runtime hooks | Drei, three, `src/ball/*` | `src/ui/MatchScene.jsx` | Medium | Keep thin |
| `src/ball/useBallPhysicsRuntime.js` | feature/scene | own ball body, possession-follow, release profiles, frame-step physics, and snapshot cadence | scene props, callbacks, ball rule bridge | physics runtime behavior and ball actions | cannon, R3F, config | `src/SoccerBallModel.jsx` | High | Keep; central ball owner |
| `src/ball/useBallCommandAdapter.js` | feature/scene | translate keyboard/shot/tackle/ball-action commands into ball runtime actions | commands, input props, ball runtime refs/actions | applied ball/tackle actions and bridge wiring | three, config, ball runtime helpers | `src/SoccerBallModel.jsx` | High | Keep |
| `src/ball/useBallRuleBridge.js` | feature/scene | shape and dedupe possession, shot-charge, kick-release, tackle, shot, and snapshot callbacks | runtime callback props | normalized callback emissions | React refs/callbacks | `src/SoccerBallModel.jsx` | Medium | Keep |
| `src/GoalNet.jsx` | feature/scene | render goal and detect score triggers | goal props, model asset | goal mesh and goal callbacks | GLTF loader, physics | `src/ui/MatchScene.jsx` | High | Keep; change with tests |
| `src/SoccerPlayer.jsx` | shared scene | render player/keeper visuals | player state and animation props | player mesh tree | three/R3F | `src/ui/MatchScene.jsx` | Medium | Keep |
| `src/playerAnimation.js` | utility | map runtime modes to animation labels | controller mode/state | animation state helpers | AI/controller modes | scene, tests | Low | Keep |
| `src/ui/AppShell.jsx` | shared UI | top-level DOM shell | shell props, children | app wrapper markup | CSS/runtime policy | `AppRoot` | Low | Keep |
| `src/ui/LandingFlow.jsx` | shared UI/orchestration | landing screen branch composition | landing props | landing UI subtree | `LandingHero`, `LandingSetupPanel`, `LandingTitleScreen` | `AppRoot` | Low | Keep |
| `src/ui/LandingHero.jsx` | shared UI | landing visual hero | title/team props | hero markup | CSS only | `LandingFlow` | Low | Keep |
| `src/ui/LandingSetupPanel.jsx` | shared UI | landing setup controls | options, callbacks | setup UI markup | config option props | `LandingFlow` | Medium | Keep |
| `src/ui/LandingTitleScreen.jsx` | shared UI | title/start screen | landing callbacks | title UI markup | CSS only | `LandingFlow` | Low | Keep |
| `src/ui/MatchHud.jsx` | shared UI/orchestration | choose desktop/mobile HUD and overlays | HUD props, runtime policy | HUD branch tree | HUD subcomponents | `AppRoot` | Medium | Keep |
| `src/ui/MatchHudChrome.jsx` | shared UI | scoreboard/banner chrome | scores, events, state | scoreboard and event banner | CSS only | `MatchHud`, tests | Low | Keep |
| `src/ui/DesktopMatchHud.jsx` | shared UI | desktop HUD path | HUD props | desktop overlay | `MatchStoryPanel`, options UI | `MatchHud` | Medium | Keep |
| `src/ui/MobileMatchHud.jsx` | shared UI | compact mobile HUD path | HUD props, mobile controls | mobile overlay and bottom sheet | `MobileControlDock`, debug overlay | `MatchHud` | Medium | Keep |
| `src/ui/MobileControlDock.jsx` | shared UI | touch joystick and action cluster | control handlers/settings | touch controls UI | mobile control props | `MobileMatchHud` | Medium | Keep |
| `src/ui/MobileDebugOverlay.jsx` | shared UI | mobile debug/status view | runtime/mobile props | debug overlay | CSS only | `MobileMatchHud` | Low | Keep |
| `src/ui/MatchOptionsPanel.jsx` | shared UI | camera, difficulty, sound, input options | option values + callbacks | options UI | config options | coordinator, HUD/landing | Medium | Keep |
| `src/ui/MatchScene.jsx` | orchestration/scene | assemble canvas, physics, camera, ball, field, players, goals | scene props | 3D scene subtree | scene components, `CameraDirector` | `AppRoot` | High | Keep; change carefully |
| `src/ui/MatchStoryPanel.jsx` | shared UI | stats and event timeline panel | timeline/event props | story/stats UI | event data only | desktop HUD | Low | Keep |
| `src/ui/HalftimeOverlay.jsx` | shared UI | halftime presentation overlay | score/stats/skip props | overlay UI | CSS only | `MatchHud` | Low | Keep |
| `src/ui/EndMatchFlow.jsx` | shared UI | full-time presentation and restart entry | score/highlight props | end-of-match UI | CSS only | `AppRoot` | Low | Keep |
| `src/ui/ReplayWorldLabel.jsx` | shared UI | 3D replay label | replay props and position | world-space label | Drei Html | `MatchScene` | Low | Keep |

## AI, Config, Input, Match, Replay, Runtime, And Hooks
| File | Class | Purpose | Inputs | Outputs | Key deps | Imported by | Risk | Recommendation |
|---|---|---|---|---|---|---|---|---|
| `src/config/gameConfig.js` | config | gameplay constants and runtime options | hardcoded tunables | config objects/constants | none | broad runtime | High | Keep; isolate tunables later |
| `src/config/publicGameConfig.js` | config | parse public env into safe runtime config | Vite env | validated public config | env parsing helpers | Vite config, runtime config, tests | Medium | Keep |
| `src/config/runtimePublicGameConfig.js` | config | freeze resolved public config for runtime use | `publicGameConfig` | runtime config singleton | public config builder | coordinator | Low | Keep |
| `src/audio/startSting.js` | service | create/play/stop landing sting audio | audio URL and browser audio support | audio element helpers | browser Audio API | `useMatchSession`, tests | Low | Keep |
| `src/input/movementMapping.js` | utility | normalize movement mapping modes | input vectors, camera, mode | world-direction helpers | math helpers | player controls, tests | Low | Keep |
| `src/input/playerCommands.js` | utility | command helper logic for player input | key states and timing | command decisions | input helpers | tests / domain helpers | Low | Keep |
| `src/runtime/runtimePolicy.js` | state/config | detect mobile vs desktop policy | browser media/touch/viewport state | runtime policy object | browser APIs | coordinator, tests | Medium | Keep |
| `src/replay/ReplayDirector.js` | state/service | buffer frames and manage replay state machine | frames, replay events, timestamps | replay state/clips/current frame | replay constants | coordinator, replay hooks, tests | Medium | Keep |
| `src/match/events.js` | utility/config | event type constants and labels | event definitions | event constants | none | coordinator and rules | Low | Keep |
| `src/match/restarts.js` | utility/domain | restart type constants and restart setup helpers | restart data | staged restart objects | match rules and config | restart flow, tests | Medium | Keep |
| `src/match/teamDirections.js` | utility/domain | team attack-direction helpers | team ids and halves | direction maps/rosters | config | coordinator and AI | Medium | Keep |
| `src/match/rules/rulesEngine.js` | domain/service | offside and restart decision logic | ball/player/keeper snapshots | restart/offside decisions | restart types, event logic | `useGameRules`, AI, tests | High | Keep |
| `src/ai/goalkeeperController.js` | domain/service | goalkeeper decision/update logic | keeper state, ball state, difficulty | next keeper state, save/distribution intent | config math | `useGoalkeeperAI`, tests | Medium | Keep |
| `src/ai/opponentController.js` | domain/service | legacy opponent controller logic | player/ball/goal state | next opponent movement/action | config math | `useOpponentAI`, tests | Low | Archive/merge only if legacy path retained |
| `src/ai/outfieldController.js` | domain/service | active outfield AI controller logic | actor/team context, ball state, goal targets | next AI state and optional action command | rules engine, config | `useOutfieldAI`, animation helpers, tests | High | Keep; change with tests |
| `src/hooks/useMatchFlow.js` | state | match clock and halftime/full-time boundaries | game state, current half, replay state | time updates and boundary callbacks | config | coordinator, tests | Medium | Keep |
| `src/hooks/useMatchEvents.js` | state | event banner, timeline, momentum, stat updates | clock, replay ref, events | event state mutators | match events | coordinator | Medium | Keep |
| `src/hooks/useMatchRuntimeEffects.js` | orchestration | timer-heavy runtime effects and policy refresh | refs, runtime state, setters | interval/timeouts and env-driven updates | runtime policy, config | coordinator, tests | High | Keep; split later only if needed |
| `src/hooks/useMatchSession.js` | orchestration/state | reset transaction, intro flow, pause, scenario staging | many refs/setters and session options | reset/start/pause handlers | audio, config, helpers | coordinator, tests | High | Keep; split |
| `src/hooks/useMobileControls.js` | orchestration | touch control semantics and bridge | runtime policy, bridges, handlers | mobile control API | control refs and callbacks | coordinator | High | Keep |
| `src/hooks/usePlayerControls.js` | orchestration | keyboard input, movement ticks, action hotkeys | runtime props, refs, handlers | input bridge and movement commands | input helpers, config | coordinator, tests | High | Keep; split later |
| `src/hooks/usePowerPlay.js` | state/orchestration | power-zone spawn/expiry timing | game state, refs, setters | boost timing behavior | config | coordinator | Medium | Keep |
| `src/hooks/usePresentationFlow.js` | state | halftime presentation state machine | callbacks and halftime triggers | halftime overlay state | timers/config | coordinator | Medium | Keep |
| `src/hooks/useReplayOrchestration.js` | orchestration | replay tick interval | replay ref and setters | replay frame/state refresh | `ReplayDirector` | `useReplayFlow`, tests | Medium | Keep |
| `src/hooks/useReplayFlow.js` | orchestration | replay skip/start/cancel control | replay state, refs, callbacks | replay control handlers | `useReplayOrchestration`, replay constants | `useReplayPresentation` | Medium | Keep |
| `src/hooks/useReplayPresentation.js` | orchestration/state | highlight playlist and replay presentation glue | replay hooks, refs, setters | replay presentation handlers | replay flow | coordinator, tests | Medium | Keep |
| `src/hooks/useRestartFlow.js` | orchestration/domain | staged kickoff/restart lifecycle | callbacks, setters, team state | restart launch/start helpers | match restarts, events | coordinator | High | Keep |
| `src/hooks/useTeamState.js` | state | active-player, possession, directions, goal assignments | ball snapshot, player state | team/possession API | team direction helpers | coordinator | High | Keep |
| `src/hooks/useGameRules.js` | orchestration/domain | apply out-of-bounds and offside rules before commands | snapshots, team state, restart handlers | command queue and restart routing | rules engine, restart helpers | coordinator | High | Keep |
| `src/hooks/useGoalkeeperAI.js` | orchestration/domain | interval wrapper for goalkeeper controller | ball snapshot, restart state, setters | timer-driven keeper updates | goalkeeper controller | coordinator, tests | Medium | Keep |
| `src/hooks/useOutfieldAI.js` | orchestration/domain | interval wrapper for outfield AI and action queue | player states, ball snapshot, team context | AI state and queued action commands | outfield controller | coordinator, tests | Medium | Keep |
| `src/hooks/useOpponentAI.js` | dead weight | legacy opponent-AI hook not used by active coordinator | legacy controller inputs | state updates | `opponentController` | none in active runtime | Low | Delete or merge after confirmation |

## Test Suites
| File | Class | Purpose | Inputs | Outputs | Key deps | Imported by | Risk | Recommendation |
|---|---|---|---|---|---|---|---|---|
| `src/AppTestHarness.jsx` | test | shared unit/integration mock harness for app-shell and runtime tests | mocked browser/runtime state | shared helpers, mocked runtime seams, grouped test support | app root/runtime modules | grouped Vitest suites | High | Keep; central harness |
| `src/tests/app-flow/app-flow.test.jsx` | test | grouped landing/setup/runtime-shell integration coverage | app test harness | integration assertions | `src/AppTestHarness.jsx` | Vitest only | Medium | Keep |
| `src/tests/match-session/match-session.test.jsx` | test | grouped intro, halftime, full-time, replay reset, and match-session coverage | app test harness | integration assertions | `src/AppTestHarness.jsx` | Vitest only | Medium | Keep |
| `src/tests/player-controls/player-controls.test.jsx` | test | grouped pass, clear, tackle, switching, and possession-control coverage | app test harness | integration assertions | `src/AppTestHarness.jsx` | Vitest only | Medium | Keep |
| `src/tests/camera/camera.test.jsx` | test | grouped camera option, replay camera, and full-time presentation coverage | app test harness | integration assertions | `src/AppTestHarness.jsx` | Vitest only | Medium | Keep |
| `src/tests/ball-runtime/ball-runtime.test.jsx` | test | grouped keeper punt, restart classification, and offside/ball-runtime coverage | app test harness | integration assertions | `src/AppTestHarness.jsx` | Vitest only | Medium | Keep |
| `src/GoalNet.test.jsx` | test | goal detection regression coverage | goal props and callbacks | unit assertions | `GoalNet` | Vitest only | Medium | Keep |
| `src/SoccerBallModel.test.jsx` | test | ball runtime regression coverage | scene props and callbacks | unit/integration assertions | `SoccerBallModel` | Vitest only | High | Keep; expand as ball splits |
| `src/SoccerField.test.jsx` | test | field rendering coverage | field props | unit assertions | `SoccerField` | Vitest only | Low | Keep |
| `src/SoccerPlayer.test.jsx` | test | player rendering coverage | player props | unit assertions | `SoccerPlayer` | Vitest only | Low | Keep |
| `src/playerAnimation.test.js` | test | animation mapping coverage | mode/state inputs | unit assertions | `playerAnimation` | Vitest only | Low | Keep |
| `src/app/useMobileTutorial.test.jsx` | test | mobile tutorial state coverage | tutorial conditions | unit assertions | `useMobileTutorial` | Vitest only | Low | Keep |
| `src/app/useSoccerTestApi.test.jsx` | test | gated E2E API exposure coverage | window flags and callbacks | unit assertions | `useSoccerTestApi` | Vitest only | Medium | Keep |
| `src/audio/startSting.test.js` | test | landing audio helper coverage | audio mock state | unit assertions | `startSting` | Vitest only | Low | Keep |
| `src/camera/CameraDirector.test.jsx` | test | camera mode behavior coverage | camera positions, replay/game states | unit assertions | `CameraDirector` | Vitest only | Medium | Keep |
| `src/config/publicGameConfig.test.js` | test | public env parsing coverage | env values | unit assertions | `publicGameConfig` | Vitest only | Low | Keep |
| `src/hooks/useGoalkeeperAI.test.jsx` | test | keeper AI hook coverage | hook state and controller outputs | unit assertions | `useGoalkeeperAI` | Vitest only | Medium | Keep |
| `src/hooks/useMatchRuntimeEffects.test.jsx` | test | runtime effects coverage | refs/setters and policy state | unit assertions | `useMatchRuntimeEffects` | Vitest only | Medium | Keep |
| `src/hooks/useMatchSession.test.jsx` | test | reset/start/scenario/pause coverage | refs/setters and session options | unit assertions | `useMatchSession` | Vitest only | High | Keep; split later |
| `src/hooks/useOutfieldAI.test.jsx` | test | outfield AI hook coverage | hook state and controller outputs | unit assertions | `useOutfieldAI` | Vitest only | Medium | Keep |
| `src/hooks/usePlayerControls.test.jsx` | test | keyboard and movement control coverage | input events and bridges | unit assertions | `usePlayerControls` | Vitest only | High | Keep |
| `src/hooks/useReplayPresentation.test.jsx` | test | replay presentation/playlist coverage | replay state and callbacks | unit assertions | `useReplayPresentation` | Vitest only | Medium | Keep |
| `src/ai/goalkeeperController.test.js` | test | keeper controller logic coverage | keeper/ball states | unit assertions | `goalkeeperController` | Vitest only | Low | Keep |
| `src/ai/opponentController.test.js` | test | legacy opponent controller coverage | controller inputs | unit assertions | `opponentController` | Vitest only | Low | Keep only while legacy code exists |
| `src/ai/outfieldController.test.js` | test | outfield controller logic coverage | team/ball contexts | unit assertions | `outfieldController` | Vitest only | Medium | Keep |
| `src/input/movementMapping.test.js` | test | movement mapping coverage | vectors/modes | unit assertions | `movementMapping` | Vitest only | Low | Keep |
| `src/input/playerCommands.test.js` | test | command helper coverage | input state | unit assertions | `playerCommands` | Vitest only | Low | Keep |
| `src/match/restarts.test.js` | test | restart helper coverage | restart inputs | unit assertions | `restarts` | Vitest only | Low | Keep |
| `src/match/rules/rulesEngine.test.js` | test | restart/offside decision coverage | snapshot inputs | unit assertions | `rulesEngine` | Vitest only | Medium | Keep |
| `src/replay/ReplayDirector.test.js` | test | replay state machine coverage | frames and replay events | unit assertions | `ReplayDirector` | Vitest only | Low | Keep |
| `src/runtime/runtimePolicy.test.js` | test | runtime policy detection coverage | browser capability inputs | unit assertions | `runtimePolicy` | Vitest only | Low | Keep |
| `e2e/matchFlowHarness.ts` | test | shared Playwright helper harness for setup, snapshots, staged scenarios, and mobile actions | live browser app and gated test API | shared E2E helper functions and exported types | Playwright, test API | grouped E2E suites | High | Keep; central harness |
| `e2e/smoke/smoke.spec.ts` | test | PR smoke coverage for boot, start, control switching, mobile shell, and goal-to-full-time happy path | live browser app and gated test API | smoke assertions | Playwright, harness | Playwright only | High | Keep lean |
| `e2e/match-flow/match-flow.spec.ts` | test | grouped landing/setup, halftime, restart, offside, and score-progression E2E coverage | live browser app and gated test API | E2E assertions | Playwright, harness | Playwright only | Medium | Keep |
| `e2e/mobile-shell/mobile-shell.spec.ts` | test | grouped compact shell, joystick, and touch-action E2E coverage | live browser app and gated test API | E2E assertions | Playwright, harness | Playwright only | Medium | Keep |
| `e2e/replay/replay.spec.ts` | test | grouped replay, halftime cutover, and full-time highlight E2E coverage | live browser app and gated test API | E2E assertions | Playwright, harness | Playwright only | Medium | Keep |
