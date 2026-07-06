import React from "react";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import useSoccerTestApi from "./useSoccerTestApi";

function SoccerTestApiHarness(props) {
  useSoccerTestApi(props);
  return null;
}

const snapshotFixture = {
  currentHalf: 1,
  runtimePolicy: {
    interactionMode: "desktop",
    formFactor: "desktop",
    orientation: "landscape",
    inputSource: "keyboard",
    hudMode: "desktop",
    controlPolicy: "full",
    cameraPolicy: "free",
    safeAreaMode: "none",
    mobileControlsEnabled: false,
    inputModeOverride: "auto",
    viewportWidth: 1280,
    viewportHeight: 720,
    coarsePointer: false,
    anyCoarsePointer: false,
    hasTouch: false,
  },
  teamAttackDirections: {
    teamOne: 1,
    teamTwo: -1,
  },
  goalAssignments: {
    negativeZ: "teamOne",
    positiveZ: "teamTwo",
  },
  gameState: "in_play",
  activeCameraMode: "broadcast_wide",
  cameraSelectionLocked: false,
  halftimeState: {
    active: false,
    canSkip: false,
    skipped: false,
    secondHalfSetupPending: false,
    replayCutoverTriggered: false,
  },
  replayState: {
    mode: "idle",
    isPlaying: false,
    canSkip: false,
    eventType: null,
    eventId: null,
    currentPlaybackIndex: 0,
    totalPlaybackFrames: 0,
    source: null,
    playlistIndex: 0,
    playlistLength: 0,
  },
  archivedReplayCount: 0,
  replayBufferedFrameCount: 0,
  mobileControlsEnabled: false,
  score: {
    teamOne: 0,
    teamTwo: 0,
  },
  activePlayerId: "player_one",
  possessionState: null,
  ballSnapshot: null,
  pendingBallAction: null,
  pendingRestart: null,
  eventTimeline: [],
  lastKickoff: null,
  outfieldAiStates: {},
  playerStates: {
    player_one: {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
    },
  },
};

describe("useSoccerTestApi", () => {
  afterEach(() => {
    delete window.__SOCCER_E2E__;
    delete window.__SOCCER_TEST_API__;
    vi.restoreAllMocks();
  });

  test("registers only in E2E mode and tears down on unmount", () => {
    const props = {
      createSnapshot: () => snapshotFixture,
      enabled: true,
      handleGoal: vi.fn(),
      handleOutOfBounds: vi.fn(),
      releaseShotCharge: vi.fn(),
      setInputModeOverride: vi.fn(),
      setLandingScreen: vi.fn(),
      setActivePlayerId: vi.fn(),
      startShotCharge: vi.fn(),
      setTimeLeft: vi.fn(),
      skipHalftime: vi.fn(),
      stageE2EScenario: vi.fn(),
      triggerPass: vi.fn(),
      triggerTackle: vi.fn(),
    };

    const initialRender = render(<SoccerTestApiHarness {...props} />);

    expect(window.__SOCCER_TEST_API__).toBeUndefined();

    initialRender.unmount();
    window.__SOCCER_E2E__ = true;
    const e2eRender = render(<SoccerTestApiHarness {...props} />);

    expect(window.__SOCCER_TEST_API__).toBeTruthy();

    e2eRender.unmount();

    expect(window.__SOCCER_TEST_API__).toBeUndefined();
  });

  test("preserves snapshot keys and proxies the public test API methods", () => {
    const handleGoal = vi.fn();
    const handleOutOfBounds = vi.fn();
    const releaseShotCharge = vi.fn();
    const setInputModeOverride = vi.fn();
    const setLandingScreen = vi.fn();
    const setActivePlayerId = vi.fn();
    const startShotCharge = vi.fn();
    const setTimeLeft = vi.fn();
    const skipHalftime = vi.fn();
    const stageE2EScenario = vi.fn();
    const triggerPass = vi.fn();
    const triggerTackle = vi.fn();

    window.__SOCCER_E2E__ = true;

    render(
      <SoccerTestApiHarness
        createSnapshot={() => snapshotFixture}
        enabled
        handleGoal={handleGoal}
        handleOutOfBounds={handleOutOfBounds}
        releaseShotCharge={releaseShotCharge}
        setInputModeOverride={setInputModeOverride}
        setLandingScreen={setLandingScreen}
        setActivePlayerId={setActivePlayerId}
        startShotCharge={startShotCharge}
        setTimeLeft={setTimeLeft}
        skipHalftime={skipHalftime}
        stageE2EScenario={stageE2EScenario}
        triggerPass={triggerPass}
        triggerTackle={triggerTackle}
      />
    );

    expect(Object.keys(window.__SOCCER_TEST_API__.getSnapshot())).toEqual(
      Object.keys(snapshotFixture)
    );

    window.__SOCCER_TEST_API__.triggerGoal("teamOne");
    window.__SOCCER_TEST_API__.triggerPhysicalGoal("negativeZ");
    window.__SOCCER_TEST_API__.triggerOutOfBounds({ side: "touchline" });
    window.__SOCCER_TEST_API__.stageScenario("teamOneOffsidePass");
    window.__SOCCER_TEST_API__.setInputModeOverride("mobile");
    window.__SOCCER_TEST_API__.setLandingScreen("menu");
    window.__SOCCER_TEST_API__.setTimeLeft(12.6);
    window.__SOCCER_TEST_API__.setActivePlayerId("player_two");
    window.__SOCCER_TEST_API__.triggerPlayerPass();
    window.__SOCCER_TEST_API__.triggerTackle();
    window.__SOCCER_TEST_API__.startShotCharge();
    window.__SOCCER_TEST_API__.releaseShotCharge();
    window.__SOCCER_TEST_API__.skipHalftime();

    expect(handleGoal).toHaveBeenNthCalledWith(1, "teamOne");
    expect(handleGoal).toHaveBeenNthCalledWith(2, "negativeZ");
    expect(handleOutOfBounds).toHaveBeenCalledWith({ side: "touchline" });
    expect(stageE2EScenario).toHaveBeenCalledWith("teamOneOffsidePass");
    expect(setInputModeOverride).toHaveBeenCalledWith("mobile");
    expect(setLandingScreen).toHaveBeenCalledWith("menu");
    expect(setTimeLeft).toHaveBeenCalledWith(13);
    expect(setActivePlayerId).toHaveBeenCalledWith("player_two");
    expect(triggerPass).toHaveBeenCalledTimes(1);
    expect(triggerTackle).toHaveBeenCalledTimes(1);
    expect(startShotCharge).toHaveBeenCalledTimes(1);
    expect(releaseShotCharge).toHaveBeenCalledTimes(1);
    expect(skipHalftime).toHaveBeenCalledTimes(1);
  });
});
