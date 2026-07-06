import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, vi } from "vitest";
import {
  BALL_RESET_DELAY_MS,
  CAMERA_CONFIG,
  GOALKEEPER_CONFIG,
  KICKOFF_CONFIG,
  MATCH_DURATION_SECONDS,
  PLAYER_PROFILES,
  PLAYER_SWITCH_CONFIG,
} from "./config/gameConfig";
import { PUBLIC_GAME_CONFIG } from "./config/runtimePublicGameConfig";

const actHarness = act;
const ballResetDelayMsHarness = BALL_RESET_DELAY_MS;
const cameraConfigHarness = CAMERA_CONFIG;
const fireEventHarness = fireEvent;
const goalkeeperConfigHarness = GOALKEEPER_CONFIG;
const kickoffConfigHarness = KICKOFF_CONFIG;
const matchDurationSecondsHarness = MATCH_DURATION_SECONDS;
const playerProfilesHarness = PLAYER_PROFILES;
const playerSwitchConfigHarness = PLAYER_SWITCH_CONFIG;
const publicGameConfigHarness = PUBLIC_GAME_CONFIG;
const renderHarness = render;
const screenHarness = screen;
const viHarness = vi;
const waitForHarness = waitFor;
const withinHarness = within;

const UNSUPPORTED_CANVAS_TAGS = new Set(["hemisphereLight", "directionalLight", "fog"]);

function stripUnsupportedCanvasNodes(children) {
  return React.Children.map(children, (child) => {
    if (
      React.isValidElement(child) &&
      typeof child.type === "string" &&
      UNSUPPORTED_CANVAS_TAGS.has(child.type)
    ) {
      return null;
    }

    return child;
  });
}

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }) => <div data-testid="canvas">{stripUnsupportedCanvasNodes(children)}</div>,
}));

let latestOrbitControlsProps = null;
vi.mock("@react-three/drei", () => ({
  OrbitControls: (props) => {
    latestOrbitControlsProps = props;
    return <div data-testid="orbit-controls" data-enabled={props.enabled ? "true" : "false"} />;
  },
  PerspectiveCamera: () => null,
  Environment: () => null,
  Html: ({ children }) => <div>{children}</div>,
  Billboard: ({ children }) => <div>{children}</div>,
  Text: ({ children, ...props }) => <div data-testid={props["data-testid"] || undefined}>{children}</div>,
}));

vi.mock(
  "@react-three/cannon",
  () => ({
    Physics: ({ children }) => <div>{children}</div>,
  }),
  { virtual: true }
);

let latestCameraDirectorProps = null;
vi.mock("./camera/CameraDirector", () => ({
  default: (props) => {
    latestCameraDirectorProps = props;
    return null;
  },
}));
vi.mock("./SoccerField", () => ({ default: () => <div data-testid="soccer-field" /> }));
let latestOutfieldAiProps = null;
vi.mock("./hooks/useOutfieldAI", () => ({
  default: (props) => {
    latestOutfieldAiProps = props;
    return null;
  },
}));
vi.mock("./hooks/useGoalkeeperAI", () => ({ default: () => null }));
let replayStateOverride = null;
let replayFrameOverride = null;
let replayHookControls = null;
let replayDirectorSyncBaseNowMs = null;
let autoResolveKickoffCommands = true;
vi.mock("./hooks/useReplayOrchestration", () => ({
  default: ({ replayDirectorRef, setReplayState, setReplayFrame }) => {
    React.useEffect(() => {
      replayHookControls = {
        replayDirectorRef,
        setReplayState,
        setReplayFrame,
      };

      if (replayStateOverride) {
        setReplayState(replayStateOverride);
      }
      setReplayFrame(replayFrameOverride);

      return () => {
        if (replayHookControls?.setReplayState === setReplayState) {
          replayHookControls = null;
        }
      };
    }, [replayDirectorRef, setReplayFrame, setReplayState]);
  },
}));
let mockSnapshotTime = 0;
vi.mock("./SoccerBallModel", () => ({
  default: ({
    resetRef,
    kickoffRef,
    scale,
    onPowerZoneEnter,
    onShotChargeChange,
    onShotEvent,
    onPossessionChange,
    onBallSnapshot,
    onOutOfBounds,
    ballActionCommand,
    onBallActionResolved,
    tackleCommand,
    onTackleResolved,
    shotPowerMultiplier,
    players = [],
  }) => {
      const [kickoffSetup, setKickoffSetup] = React.useState(null);
      const lastAutoResolvedKickoffIdRef = React.useRef(null);
      const emitAttachedPossession = (teamId, playerId) => {
        const actor = players.find((candidate) => candidate.playerId === playerId);
        const actorPosition = actor?.position || [0, 0, 0];

        onPossessionChange?.({ teamId, playerId });
        mockSnapshotTime += 34;
        onBallSnapshot?.({
          timestampMs: mockSnapshotTime,
          position: [actorPosition[0], 1.1, actorPosition[2]],
          velocity: [0, 0, 0],
          mode: "attached",
          possession: {
            teamId,
            playerId,
          },
        });
      };

      React.useEffect(() => {
        if (!resetRef) {
          return undefined;
        }

        const resetHandler = () => {};
        resetRef.current = resetHandler;

        return () => {
          if (resetRef?.current === resetHandler) {
            resetRef.current = null;
          }
        };
      }, [resetRef]);

      React.useEffect(() => {
        if (!kickoffRef) {
          return undefined;
        }

        const kickoffHandler = (nextKickoffSetup) => {
          setKickoffSetup(nextKickoffSetup);
        };
        kickoffRef.current = kickoffHandler;

        return () => {
          if (kickoffRef?.current === kickoffHandler) {
            kickoffRef.current = null;
          }
        };
      }, [kickoffRef]);

      React.useEffect(() => {
        if (
          !autoResolveKickoffCommands ||
          !ballActionCommand?.id?.startsWith("kickoff-") ||
          lastAutoResolvedKickoffIdRef.current === ballActionCommand.id
        ) {
          return;
        }

        lastAutoResolvedKickoffIdRef.current = ballActionCommand.id;
        onPossessionChange?.(null);
        onBallActionResolved?.({
          id: ballActionCommand.id,
          accepted: true,
          actorId: ballActionCommand.actorId,
          teamId: ballActionCommand.teamId,
          type: ballActionCommand.type,
          targetPlayerId: ballActionCommand.targetPlayerId || null,
        });
      }, [ballActionCommand, onBallActionResolved, onPossessionChange]);

      return (
      <div
        data-testid="soccer-ball"
        data-scale={scale}
        data-shot-power={shotPowerMultiplier}
      >
        <button
          type="button"
          data-testid="trigger-zone"
          onClick={() =>
            onPowerZoneEnter?.({
              id: `zone-${Date.now()}`,
              type: "speed",
              color: "#1dd75f",
              radius: 7,
              position: [0, 0],
            })
          }
        >
          trigger-zone
        </button>
        <button
          type="button"
          data-testid="mock-charge"
          onClick={() =>
            onShotChargeChange?.({
              isCharging: true,
              chargeRatio: 0.62,
              isPerfect: false,
              canShoot: true,
            })
          }
        >
          mock-charge
        </button>
        <button
          type="button"
          data-testid="mock-shot"
          onClick={() => onShotEvent?.({ type: "shot", teamId: "teamOne" })}
        >
          mock-shot
        </button>
        <button
          type="button"
          data-testid="mock-save"
          onClick={() => onShotEvent?.({ type: "save", teamId: "teamOne" })}
        >
          mock-save
        </button>
        <button
          type="button"
          data-testid="mock-ball-pop"
          onClick={() => onShotEvent?.({ type: "ball_pop", teamId: "teamOne" })}
        >
          mock-ball-pop
        </button>
        <button
          type="button"
          data-testid="mock-possession"
          onClick={() => onPossessionChange?.({ teamId: "teamOne", playerId: "player_one" })}
        >
          mock-possession
        </button>
        <button
          type="button"
          data-testid="mock-possession-player-two"
          onClick={() => onPossessionChange?.({ teamId: "teamOne", playerId: "player_two" })}
        >
          mock-possession-player-two
        </button>
        <button
          type="button"
          data-testid="mock-opponent-possession"
          onClick={() => onPossessionChange?.({ teamId: "teamTwo", playerId: "opponent_one" })}
        >
          mock-opponent-possession
        </button>
        <button
          type="button"
          data-testid="mock-keeper-possession"
          onClick={() => emitAttachedPossession("teamOne", "keeper-team-one")}
        >
          mock-keeper-possession
        </button>
        <button
          type="button"
          data-testid="mock-snapshot"
          onClick={() => {
            mockSnapshotTime += 34;
            onBallSnapshot?.({
              timestampMs: mockSnapshotTime,
              position: [0, 1.1, 0],
              velocity: [0, 0, -4],
              mode: "loose",
              possession: null,
            });
          }}
        >
          mock-snapshot
        </button>
        <button
          type="button"
          data-testid="mock-out-throw-in"
          onClick={() =>
            onOutOfBounds?.({
              position: [74, 1, 14],
              velocity: [0, 0, 0],
              mode: "released",
              possession: null,
              lastTouch: {
                teamId: "teamOne",
                playerId: "player_one",
              },
            })
          }
        >
          mock-out-throw-in
        </button>
        <button
          type="button"
          data-testid="mock-out-goal-kick"
          onClick={() =>
            onOutOfBounds?.({
              position: [8, 1, 88],
              velocity: [0, 0, 0],
              mode: "released",
              possession: null,
              lastTouch: {
                teamId: "teamTwo",
                playerId: "opponent_one",
              },
            })
          }
        >
          mock-out-goal-kick
        </button>
        <button
          type="button"
          data-testid="mock-out-corner"
          onClick={() =>
            onOutOfBounds?.({
              position: [-6, 1, -88],
              velocity: [0, 0, 0],
              mode: "released",
              possession: null,
              lastTouch: {
                teamId: "teamTwo",
                playerId: "opponent_one",
              },
            })
          }
        >
          mock-out-corner
        </button>
        <button
          type="button"
          data-testid="resolve-ball-action"
          onClick={() => {
            if (!ballActionCommand) {
              return;
            }

            onPossessionChange?.(null);
            onBallActionResolved?.({
              id: ballActionCommand.id,
              accepted: true,
              actorId: ballActionCommand.actorId,
              teamId: ballActionCommand.teamId,
              type: ballActionCommand.type,
              targetPlayerId: ballActionCommand.targetPlayerId || null,
            });
          }}
        >
          resolve-ball-action
        </button>
        <button
          type="button"
          data-testid="resolve-tackle"
          onClick={() => {
            if (!tackleCommand) {
              return;
            }

            onPossessionChange?.(null);
            onTackleResolved?.({
              id: tackleCommand.id,
              accepted: true,
              actorId: tackleCommand.actorId,
              teamId: tackleCommand.teamId,
              carrierId: tackleCommand.carrierId || null,
            });
          }}
        >
          resolve-tackle
        </button>
        <div data-testid="ball-action-command">{ballActionCommand?.id || ""}</div>
        <div data-testid="tackle-command">{tackleCommand?.id || ""}</div>
        <div data-testid="kickoff-setup">{kickoffSetup ? JSON.stringify(kickoffSetup) : ""}</div>
      </div>
    );
  },
}));
vi.mock("./SoccerPlayer", () => ({
  default: ({ playerId, isActive, isGoalkeeper, position, animationState }) => (
    <div
      data-testid={isGoalkeeper ? "soccer-keeper" : "soccer-player"}
      data-player-id={playerId}
      data-is-active={isActive ? "true" : "false"}
      data-animation-state={animationState}
      data-position={JSON.stringify(position)}
    />
  ),
}));
vi.mock("./GoalNet", () => ({
  default: ({ goalId, goalSide, onGoal, active }) => (
    <button
      type="button"
      data-testid={`goal-${goalId}`}
      data-goal-id={goalId}
      data-goal-side={goalSide === "negativeZ" ? "negative-z" : "positive-z"}
      onClick={() => onGoal(goalSide || goalId)}
      disabled={!active}
    >
      goal-{goalId}
    </button>
  ),
}));

let App;
let mockAudioInstances = [];
let originalAudio = null;
const originalInnerWidth = window.innerWidth;
const originalInnerHeight = window.innerHeight;
const originalMaxTouchPoints = navigator.maxTouchPoints;
const defaultE2ETestApiEnabled = true;

beforeAll(async () => {
  ({ default: App } = await import("./App"));
});

beforeEach(() => {
  mockSnapshotTime = 0;
  latestCameraDirectorProps = null;
  latestOrbitControlsProps = null;
  latestOutfieldAiProps = null;
  replayStateOverride = null;
  replayFrameOverride = null;
  replayHookControls = null;
  replayDirectorSyncBaseNowMs = null;
  autoResolveKickoffCommands = true;
  PUBLIC_GAME_CONFIG.features.enableE2ETestApi = defaultE2ETestApiEnabled;
  delete window.__SOCCER_E2E__;
  delete window.__SOCCER_TEST_API__;
  delete window.matchMedia;
  window.localStorage.clear();
  mockAudioInstances = [];
  originalAudio = globalThis.Audio;
  globalThis.Audio = vi.fn().mockImplementation(function MockAudio(src) {
    this.src = src;
    this.preload = "";
    this.volume = 1;
    this.currentTime = 0;
    this.play = vi.fn(() => Promise.resolve());
    this.pause = vi.fn();
    mockAudioInstances.push(this);
  });
});

afterEach(() => {
  globalThis.Audio = originalAudio;
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: originalInnerWidth,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: originalInnerHeight,
  });
  Object.defineProperty(navigator, "maxTouchPoints", {
    configurable: true,
    value: originalMaxTouchPoints,
  });
});

function startAndSkipIntro() {
  fireEvent.click(screen.getByRole("button", { name: "Press Start" }));
  fireEvent.click(screen.getByRole("button", { name: "Skip Intro" }));
}

function openMatchSetup() {
  fireEvent.click(screen.getByRole("button", { name: "Match Setup" }));
}

function mockMobileRuntime({ width = 390, height = 844, maxTouchPoints = 5 } = {}) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: height,
  });
  Object.defineProperty(navigator, "maxTouchPoints", {
    configurable: true,
    value: maxTouchPoints,
  });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query) => ({
      matches:
        query === "(pointer: coarse)" ||
        query === "(any-pointer: coarse)" ||
        query === "(prefers-reduced-motion: reduce)"
          ? query !== "(prefers-reduced-motion: reduce)"
          : false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function syncReplayDirector(elapsedMs) {
  if (replayDirectorSyncBaseNowMs == null) {
    replayDirectorSyncBaseNowMs = performance.now();
  }

  const targetNowMs = replayDirectorSyncBaseNowMs + elapsedMs;
  act(() => {
    const nextState = replayHookControls.replayDirectorRef.current.update(targetNowMs);
    replayHookControls.setReplayState(nextState);
    replayHookControls.setReplayFrame(replayHookControls.replayDirectorRef.current.getCurrentFrame());
  });
}

function getMockPlayer(playerId) {
  return screen
    .getAllByTestId("soccer-player")
    .find((playerNode) => playerNode.dataset.playerId === playerId);
}

function getMockKeeper(playerId) {
  return screen
    .getAllByTestId("soccer-keeper")
    .find((playerNode) => playerNode.dataset.playerId === playerId);
}

function seedReplayBuffer(frameCount = 10) {
  for (let index = 0; index < frameCount; index += 1) {
    fireEvent.click(screen.getByTestId("mock-snapshot"));
  }
}

function primeCpuAutomationState() {
  act(() => {
    latestOutfieldAiProps.teamAttackMemoryRef.current = {
      teamOne: {
        possessionStartMs: null,
        ballZone: "midfield",
        actionLocks: {},
      },
      teamTwo: {
        possessionStartMs: 2_400,
        ballZone: "attacking_third",
        actionLocks: {
          opponent_one: {
            mode: "carry",
            expiresAtMs: 99_999,
          },
        },
      },
    };

    latestOutfieldAiProps.queueBallActionCommand({
      id: "cpu-shot-opponent_one-seeded",
      actorId: "opponent_one",
      teamId: "teamTwo",
      type: "shot",
      targetPlayerId: null,
      targetPosition: [6, 0, 78],
      power: 1.2,
    });
  });
}

function getLatestCameraDirectorProps() {
  return latestCameraDirectorProps;
}

function getLatestOrbitControlsProps() {
  return latestOrbitControlsProps;
}

function getLatestOutfieldAiProps() {
  return latestOutfieldAiProps;
}

function getReplayHookControls() {
  return replayHookControls;
}

function getMockAudioInstances() {
  return mockAudioInstances;
}

function setReplayStateOverride(nextReplayState) {
  replayStateOverride = nextReplayState;
}

function setReplayFrameOverride(nextReplayFrame) {
  replayFrameOverride = nextReplayFrame;
}

function setAutoResolveKickoffCommands(enabled) {
  autoResolveKickoffCommands = enabled;
}

export {
  actHarness as act,
  App,
  ballResetDelayMsHarness as BALL_RESET_DELAY_MS,
  cameraConfigHarness as CAMERA_CONFIG,
  goalkeeperConfigHarness as GOALKEEPER_CONFIG,
  kickoffConfigHarness as KICKOFF_CONFIG,
  matchDurationSecondsHarness as MATCH_DURATION_SECONDS,
  playerProfilesHarness as PLAYER_PROFILES,
  playerSwitchConfigHarness as PLAYER_SWITCH_CONFIG,
  publicGameConfigHarness as PUBLIC_GAME_CONFIG,
  fireEventHarness as fireEvent,
  getLatestCameraDirectorProps,
  getLatestOrbitControlsProps,
  getLatestOutfieldAiProps,
  getMockAudioInstances,
  getMockKeeper,
  getMockPlayer,
  getReplayHookControls,
  mockMobileRuntime,
  openMatchSetup,
  primeCpuAutomationState,
  renderHarness as render,
  screenHarness as screen,
  seedReplayBuffer,
  setAutoResolveKickoffCommands,
  setReplayFrameOverride,
  setReplayStateOverride,
  startAndSkipIntro,
  syncReplayDirector,
  viHarness as vi,
  waitForHarness as waitFor,
  withinHarness as within,
};

