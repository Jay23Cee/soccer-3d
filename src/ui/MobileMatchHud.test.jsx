import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { GAME_STATES } from "../config/gameConfig";
import MobileMatchHud from "./MobileMatchHud";

function createMobileControls() {
  return {
    cancelShoot: vi.fn(),
    clearAllInputs: vi.fn(),
    mobileInputState: {
      actionStates: {
        clear: "idle",
        pass: "idle",
        shoot: "idle",
        sprint: "idle",
        switch: "idle",
        tackle: "idle",
      },
      activePointerCount: 0,
      rawJoystickVector: { x: 0, z: 0 },
      resolvedMovementVector: { x: 0, z: 0 },
    },
    releaseShoot: vi.fn(),
    setActivePointerCount: vi.fn(),
    setMovementVector: vi.fn(),
    setSprintHeld: vi.fn(),
    startShoot: vi.fn(),
    tapClear: vi.fn(),
    tapPass: vi.fn(),
    tapSwitch: vi.fn(),
    tapTackle: vi.fn(),
  };
}

function buildProps(overrides = {}) {
  return {
    activeBoost: null,
    activeMovementSpeed: 6.1,
    activePlayerStrength: "Balanced",
    activeProfile: {
      label: "Player One",
      playerId: "player_one",
    },
    activeStaminaPercent: 100,
    appTitle: "GoalRush",
    boostTimeLeftMs: 0,
    comboMultiplier: 1,
    comboStreak: 0,
    comboWarning: false,
    cpuPhaseLabel: "Shape",
    difficulty: "normal",
    eventTimeline: [],
    gameState: GAME_STATES.IN_PLAY,
    handleSkipReplay: vi.fn(),
    helpText: "Help",
    matchEvent: null,
    matchStats: {
      possession: {
        teamOne: 0.5,
      },
      shots: {
        teamOne: 0,
        teamTwo: 0,
      },
    },
    mobileControlSettings: {
      controlOpacity: "medium",
      controlSize: "medium",
      joystickMode: "fixed",
      leftHandedMode: false,
      showDebugOverlay: false,
      showLabels: true,
      vibrationEnabled: false,
    },
    mobileControls: createMobileControls(),
    mobileTutorialOpen: false,
    onDismissMobileTutorial: vi.fn(),
    onOpenMobileTutorial: vi.fn(),
    onResetBall: vi.fn(),
    onToggleOptions: vi.fn(),
    optionsExpanded: false,
    optionsPanel: null,
    playerControlsEnabled: true,
    possessionOwnerLabel: "Player One",
    possessionState: {
      playerId: "player_one",
      teamId: "teamOne",
    },
    primaryOpponentAiState: null,
    replayState: {
      canSkip: false,
      eventType: null,
      isPlaying: false,
      mode: "idle",
      playlistIndex: 0,
      playlistLength: 0,
      source: null,
    },
    returnToLandingHub: vi.fn(),
    runtimePolicy: {
      orientation: "portrait",
    },
    showLandscapeRecommendation: false,
    shotMeterPercent: 65,
    shotMeterState: {
      canShoot: true,
      chargeRatio: 0.65,
      isCharging: true,
      isPerfect: false,
    },
    showShotMeter: true,
    skipIntro: vi.fn(),
    sprintStatusLabel: "OFF",
    statusLabel: "Status: In Play",
    teamOne: {
      shortName: "BRA",
    },
    teamOneScore: 0,
    teamTwo: {
      shortName: "ARG",
    },
    teamTwoScore: 0,
    timeLeft: 120,
    togglePause: vi.fn(),
    ...overrides,
  };
}

describe("MobileMatchHud", () => {
  test("shows the live shot meter only while charging", () => {
    const { rerender } = render(<MobileMatchHud {...buildProps()} />);

    expect(screen.getByTestId("mobile-live-shot-meter")).toHaveTextContent("Shot Power");

    rerender(
      <MobileMatchHud
        {...buildProps({
          shotMeterPercent: 0,
          shotMeterState: {
            canShoot: false,
            chargeRatio: 0,
            isCharging: false,
            isPerfect: false,
          },
        })}
      />
    );

    expect(screen.queryByTestId("mobile-live-shot-meter")).not.toBeInTheDocument();
  });

  test("shows the live stamina meter only while sprinting or recovering", () => {
    const { rerender } = render(
      <MobileMatchHud
        {...buildProps({
          activeStaminaPercent: 82,
          sprintStatusLabel: "OFF",
        })}
      />
    );

    expect(screen.getByTestId("mobile-live-stamina-meter")).toHaveTextContent("Stamina");

    rerender(
      <MobileMatchHud
        {...buildProps({
          activeStaminaPercent: 100,
          sprintStatusLabel: "OFF",
        })}
      />
    );

    expect(screen.queryByTestId("mobile-live-stamina-meter")).not.toBeInTheDocument();
  });

  test("surfaces the current mobile action state from possession", () => {
    const { rerender } = render(<MobileMatchHud {...buildProps()} />);

    expect(screen.getByTestId("mobile-action-state-chip")).toHaveTextContent("Shoot / Pass ready");

    rerender(
      <MobileMatchHud
        {...buildProps({
          possessionOwnerLabel: "Opponent One",
          possessionState: {
            playerId: "opponent_one",
            teamId: "teamTwo",
          },
        })}
      />
    );

    expect(screen.getByTestId("mobile-action-state-chip")).toHaveTextContent("Defend / Tackle");
  });
});
