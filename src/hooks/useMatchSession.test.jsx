import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  GAME_STATES,
  INTRO_CONFIG,
  MATCH_DURATION_SECONDS,
  REPLAY_CONFIG,
} from "../config/gameConfig";
import { createShotMeterState } from "../app/appHelpers";
import useMatchSession from "./useMatchSession";

vi.mock("../audio/startSting", () => ({
  createStartStingAudio: vi.fn(() => ({ id: "start-sting" })),
  playStartSting: vi.fn(() => vi.fn()),
  stopStartSting: vi.fn(),
}));

function MatchSessionHarness({
  actionRef,
  clearComboState,
  clearCpuAutomationState,
  clearPlayerInput,
  initialState,
  nowMs,
  onSnapshot,
  refs,
  resetActionCooldowns,
  resetMatchEvents,
  resetPresentationFlow,
  resetReplayPresentationStateRef,
  resetTeamStateForMatchStart,
  resetTeamStateForScenario,
  safeResetBall,
  soundEnabled,
  startKickoffRestartRef,
}) {
  const [activeBoost, setActiveBoost] = React.useState(initialState.activeBoost);
  const [activePlayerId, setActivePlayerId] = React.useState(initialState.activePlayerId);
  const [activePowerZone, setActivePowerZone] = React.useState(initialState.activePowerZone);
  const [boostTimeLeftMs, setBoostTimeLeftMs] = React.useState(initialState.boostTimeLeftMs);
  const [cameraNudge, setCameraNudge] = React.useState(initialState.cameraNudge);
  const [cameraState, setCameraState] = React.useState(initialState.cameraState);
  const [currentHalf, setCurrentHalf] = React.useState(initialState.currentHalf);
  const [gameState, setGameState] = React.useState(initialState.gameState);
  const [goalkeeperState, setGoalkeeperState] = React.useState(initialState.goalkeeperState);
  const [introProgress, setIntroProgress] = React.useState(initialState.introProgress);
  const [isSprintHeld, setIsSprintHeld] = React.useState(initialState.isSprintHeld);
  const [landingScreen, setLandingScreen] = React.useState(initialState.landingScreen);
  const [matchEvent, setMatchEvent] = React.useState(initialState.matchEvent);
  const [optionsExpanded, setOptionsExpanded] = React.useState(initialState.optionsExpanded);
  const [outfieldAiStates, setOutfieldAiStates] = React.useState(initialState.outfieldAiStates);
  const [overlayPulseType, setOverlayPulseType] = React.useState(initialState.overlayPulseType);
  const [pendingRestart, setPendingRestart] = React.useState(initialState.pendingRestart);
  const [playerStates, setPlayerStates] = React.useState(initialState.playerStates);
  const [replayFrame, setReplayFrame] = React.useState(initialState.replayFrame);
  const [replayState, setReplayState] = React.useState(initialState.replayState);
  const [shotMeterState, setShotMeterState] = React.useState(initialState.shotMeterState);
  const [tackleCommand, setTackleCommand] = React.useState(initialState.tackleCommand);
  const [teamOneScore, setTeamOneScore] = React.useState(initialState.teamOneScore);
  const [teamTwoScore, setTeamTwoScore] = React.useState(initialState.teamTwoScore);
  const [timeLeft, setTimeLeft] = React.useState(initialState.timeLeft);

  const api = useMatchSession({
    aiLastUpdateAtRef: refs.aiLastUpdateAtRef,
    ballResetRef: refs.ballResetRef,
    boostExpireTimeoutRef: refs.boostExpireTimeoutRef,
    cameraPovMode: initialState.cameraPovMode,
    clearComboState,
    clearCpuAutomationState,
    clearPlayerInput,
    goalResetTimeoutRef: refs.goalResetTimeoutRef,
    goalkeeperLastUpdateAtRef: refs.goalkeeperLastUpdateAtRef,
    halftimeTriggeredRef: refs.halftimeTriggeredRef,
    kickoffCommandTimeoutRef: refs.kickoffCommandTimeoutRef,
    keeperPuntSequenceRef: refs.keeperPuntSequenceRef,
    lastKickoffRef: refs.lastKickoffRef,
    lastPlayerSwitchAtRef: refs.lastPlayerSwitchAtRef,
    lastPossessionTickAtRef: refs.lastPossessionTickAtRef,
    nowMs,
    pendingControlTransferRef: refs.pendingControlTransferRef,
    pendingKickoffRef: refs.pendingKickoffRef,
    powerZoneExpireTimeoutRef: refs.powerZoneExpireTimeoutRef,
    powerZoneSpawnTimeoutRef: refs.powerZoneSpawnTimeoutRef,
    replayActive: initialState.replayActive,
    replayDirectorRef: refs.replayDirectorRef,
    resetActionCooldowns,
    resetMatchEvents,
    resetPresentationFlow,
    resetReplayPresentationStateRef,
    resetTeamStateForMatchStart,
    resetTeamStateForScenario,
    safeResetBall,
    setActiveBoost,
    setActivePlayerId,
    setActivePowerZone,
    setBallActionCommand: initialState.setBallActionCommand,
    setBoostTimeLeftMs,
    setCameraNudge,
    setCameraState,
    setCurrentHalf,
    setGameState,
    setGoalkeeperState,
    setIntroProgress,
    setIsSprintHeld,
    setLandingScreen,
    setMatchEvent,
    setOptionsExpanded,
    setOutfieldAiStates,
    setOverlayPulseType,
    setPendingRestart,
    setPlayerStates,
    setReplayFrame,
    setReplayState,
    setShotMeterState,
    setTackleCommand,
    setTeamOneScore,
    setTeamTwoScore,
    setTimeLeft,
    soundEnabled,
    startKickoffRestartRef,
  });

  React.useEffect(() => {
    actionRef.current = api;
  }, [actionRef, api]);

  React.useEffect(() => {
    onSnapshot({
      activeBoost,
      activePlayerId,
      activePowerZone,
      boostTimeLeftMs,
      cameraNudge,
      cameraState,
      currentHalf,
      gameState,
      goalkeeperState,
      introProgress,
      isSprintHeld,
      landingScreen,
      matchEvent,
      optionsExpanded,
      outfieldAiStates,
      overlayPulseType,
      pendingRestart,
      playerStates,
      replayFrame,
      replayState,
      shotMeterState,
      tackleCommand,
      teamOneScore,
      teamTwoScore,
      timeLeft,
    });
  }, [
    activeBoost,
    activePlayerId,
    activePowerZone,
    boostTimeLeftMs,
    cameraNudge,
    cameraState,
    currentHalf,
    gameState,
    goalkeeperState,
    introProgress,
    isSprintHeld,
    landingScreen,
    matchEvent,
    onSnapshot,
    optionsExpanded,
    outfieldAiStates,
    overlayPulseType,
    pendingRestart,
    playerStates,
    replayFrame,
    replayState,
    shotMeterState,
    tackleCommand,
    teamOneScore,
    teamTwoScore,
    timeLeft,
  ]);

  return null;
}

function createInitialState(overrides = {}) {
  return {
    activeBoost: {
      type: "speed",
    },
    activePlayerId: "player_two",
    activePowerZone: {
      id: "zone-1",
    },
    boostTimeLeftMs: 1200,
    cameraNudge: [1, 1, 1],
    cameraPovMode: "broadcast_wide",
    cameraState: {
      mode: "broadcast_wide",
      position: [0, 60, 80],
      target: [0, 0, 0],
      fov: 45,
    },
    currentHalf: 2,
    gameState: GAME_STATES.HALFTIME,
    goalkeeperState: {
      teamOne: {
        teamId: "teamOne",
      },
      teamTwo: {
        teamId: "teamTwo",
      },
    },
    introProgress: 0,
    isSprintHeld: true,
    landingScreen: "menu",
    matchEvent: {
      type: "goal",
    },
    optionsExpanded: true,
    outfieldAiStates: {
      opponent_one: {
        mode: "press",
      },
    },
    overlayPulseType: "goal",
    pendingRestart: {
      id: "restart-1",
    },
    playerStates: {
      player_one: {
        position: [0, 0, 0],
      },
    },
    replayActive: false,
    replayFrame: {
      ball: {
        position: [0, 4, 0],
      },
    },
    replayState: {
      canSkip: false,
      currentPlaybackIndex: 0,
      eventId: null,
      eventType: null,
      isPlaying: false,
      mode: REPLAY_CONFIG.STATE.IDLE,
      playlistIndex: 0,
      playlistLength: 0,
      source: null,
      totalPlaybackFrames: 0,
    },
    setBallActionCommand: vi.fn(),
    shotMeterState: createShotMeterState({
      canShoot: true,
      chargeRatio: 0.4,
      isCharging: true,
    }),
    tackleCommand: {
      id: "tackle-1",
    },
    teamOneScore: 3,
    teamTwoScore: 1,
    timeLeft: 41,
    ...overrides,
  };
}

function renderMatchSession(overrides = {}) {
  let latestSnapshot = null;
  const actionRef = {
    current: null,
  };
  const refs = {
    aiLastUpdateAtRef: { current: 10 },
    ballResetRef: { current: vi.fn() },
    boostExpireTimeoutRef: { current: null },
    goalResetTimeoutRef: { current: null },
    goalkeeperLastUpdateAtRef: { current: 20 },
    halftimeTriggeredRef: { current: true },
    kickoffCommandTimeoutRef: { current: null },
    keeperPuntSequenceRef: { current: null },
    lastKickoffRef: { current: { id: "kickoff-1" } },
    lastPlayerSwitchAtRef: { current: 30 },
    lastPossessionTickAtRef: { current: 40 },
    pendingControlTransferRef: { current: { id: "control-1" } },
    pendingKickoffRef: { current: { id: "kickoff-pending" } },
    powerZoneExpireTimeoutRef: { current: null },
    powerZoneSpawnTimeoutRef: { current: null },
    replayDirectorRef: { current: { marker: "old-director" } },
  };
  const clearComboState = vi.fn();
  const clearCpuAutomationState = vi.fn();
  const clearPlayerInput = vi.fn();
  const resetActionCooldowns = vi.fn();
  const resetMatchEvents = vi.fn();
  const resetPresentationFlow = vi.fn();
  const resetReplayPresentationStateRef = {
    current: vi.fn(),
  };
  const resetTeamStateForMatchStart = vi.fn();
  const resetTeamStateForScenario = vi.fn();
  const safeResetBall = vi.fn();
  const startKickoffRestartRef = {
    current: vi.fn(),
  };
  const initialState = createInitialState(overrides.initialState);

  const result = render(
    <MatchSessionHarness
      actionRef={actionRef}
      clearComboState={clearComboState}
      clearCpuAutomationState={clearCpuAutomationState}
      clearPlayerInput={clearPlayerInput}
      initialState={initialState}
      nowMs={overrides.nowMs || (() => performance.now())}
      onSnapshot={(nextSnapshot) => {
        latestSnapshot = nextSnapshot;
      }}
      refs={refs}
      resetActionCooldowns={resetActionCooldowns}
      resetMatchEvents={resetMatchEvents}
      resetPresentationFlow={resetPresentationFlow}
      resetReplayPresentationStateRef={resetReplayPresentationStateRef}
      resetTeamStateForMatchStart={resetTeamStateForMatchStart}
      resetTeamStateForScenario={resetTeamStateForScenario}
      safeResetBall={safeResetBall}
      soundEnabled={overrides.soundEnabled ?? true}
      startKickoffRestartRef={startKickoffRestartRef}
    />
  );

  return {
    ...result,
    actionRef,
    clearComboState,
    clearCpuAutomationState,
    clearPlayerInput,
    getSnapshot: () => latestSnapshot,
    refs,
    resetActionCooldowns,
    resetMatchEvents,
    resetPresentationFlow,
    resetReplayPresentationStateRef,
    resetTeamStateForMatchStart,
    resetTeamStateForScenario,
    safeResetBall,
    startKickoffRestartRef,
  };
}

describe("useMatchSession", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("handleLandingStartMatch enters the intro flow and hands off to kickoff after the timer", () => {
    vi.useFakeTimers();

    const { actionRef, getSnapshot, safeResetBall, startKickoffRestartRef } = renderMatchSession({
      initialState: {
        activeBoost: null,
        activePowerZone: null,
        currentHalf: 1,
        gameState: GAME_STATES.IDLE,
        landingScreen: "title",
        optionsExpanded: false,
        replayState: {
          canSkip: false,
          currentPlaybackIndex: 0,
          eventId: null,
          eventType: null,
          isPlaying: false,
          mode: REPLAY_CONFIG.STATE.IDLE,
          playlistIndex: 0,
          playlistLength: 0,
          source: null,
          totalPlaybackFrames: 0,
        },
        teamOneScore: 0,
        teamTwoScore: 0,
        timeLeft: MATCH_DURATION_SECONDS,
      },
    });

    act(() => {
      actionRef.current.handleLandingStartMatch();
      vi.advanceTimersByTime(0);
    });

    expect(getSnapshot().gameState).toBe(GAME_STATES.INTRO);
    expect(safeResetBall).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(INTRO_CONFIG.DURATION_MS);
    });

    expect(getSnapshot().introProgress).toBe(1);
    expect(startKickoffRestartRef.current).toHaveBeenCalledTimes(1);
  });

  test("skipIntro immediately finishes the intro and only starts kickoff once", () => {
    vi.useFakeTimers();

    const { actionRef, getSnapshot, startKickoffRestartRef } = renderMatchSession({
      initialState: {
        currentHalf: 1,
        gameState: GAME_STATES.IDLE,
        landingScreen: "title",
        optionsExpanded: false,
      },
    });

    act(() => {
      actionRef.current.handleLandingStartMatch();
      vi.advanceTimersByTime(120);
      actionRef.current.skipIntro();
      vi.advanceTimersByTime(INTRO_CONFIG.DURATION_MS);
    });

    expect(getSnapshot().introProgress).toBe(1);
    expect(startKickoffRestartRef.current).toHaveBeenCalledTimes(1);
  });

  test("togglePause pauses and resumes live play while clearing CPU automation", () => {
    const { actionRef, clearCpuAutomationState, getSnapshot } = renderMatchSession({
      initialState: {
        currentHalf: 1,
        gameState: GAME_STATES.IN_PLAY,
        landingScreen: "title",
      },
    });

    act(() => {
      actionRef.current.togglePause();
    });

    expect(getSnapshot().gameState).toBe(GAME_STATES.PAUSED);

    act(() => {
      actionRef.current.togglePause();
    });

    expect(getSnapshot().gameState).toBe(GAME_STATES.IN_PLAY);
    expect(clearCpuAutomationState).toHaveBeenCalledTimes(2);
  });

  test("returnToLandingHub fully resets a dirty halftime session back to the landing screen", () => {
    const {
      actionRef,
      getSnapshot,
      refs,
      resetMatchEvents,
      resetReplayPresentationStateRef,
      resetTeamStateForMatchStart,
    } = renderMatchSession();

    act(() => {
      actionRef.current.returnToLandingHub();
    });

    expect(getSnapshot()).toMatchObject({
      activeBoost: null,
      activePowerZone: null,
      currentHalf: 1,
      gameState: GAME_STATES.IDLE,
      introProgress: 0,
      landingScreen: "title",
      optionsExpanded: false,
      teamOneScore: 0,
      teamTwoScore: 0,
      timeLeft: MATCH_DURATION_SECONDS,
    });
    expect(refs.halftimeTriggeredRef.current).toBe(false);
    expect(resetTeamStateForMatchStart).toHaveBeenCalledTimes(1);
    expect(resetMatchEvents).toHaveBeenCalledTimes(1);
    expect(resetReplayPresentationStateRef.current).toHaveBeenCalledTimes(1);
  });

  test("stageE2EScenario uses the shared reset transaction before resuming live play", () => {
    vi.useFakeTimers();

    const {
      actionRef,
      clearComboState,
      clearCpuAutomationState,
      clearPlayerInput,
      getSnapshot,
      resetActionCooldowns,
      resetMatchEvents,
      resetReplayPresentationStateRef,
      resetTeamStateForScenario,
      safeResetBall,
    } = renderMatchSession();

    let staged = false;
    act(() => {
      staged = actionRef.current.stageE2EScenario("teamTwoAttack");
    });

    expect(staged).toBe(true);
    expect(getSnapshot()).toMatchObject({
      currentHalf: 1,
      gameState: GAME_STATES.PAUSED,
      introProgress: 0,
      teamOneScore: 0,
      teamTwoScore: 0,
      timeLeft: MATCH_DURATION_SECONDS,
    });
    expect(clearComboState).toHaveBeenCalledTimes(1);
    expect(clearCpuAutomationState).toHaveBeenCalledTimes(1);
    expect(clearPlayerInput).toHaveBeenCalledTimes(1);
    expect(resetActionCooldowns).toHaveBeenCalledTimes(1);
    expect(resetMatchEvents).toHaveBeenCalledTimes(1);
    expect(resetReplayPresentationStateRef.current).toHaveBeenCalledTimes(1);
    expect(resetTeamStateForScenario).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(60);
    });

    expect(safeResetBall).toHaveBeenCalledWith({
      actorId: "opponent_one",
      attach: true,
    });
    expect(getSnapshot().gameState).toBe(GAME_STATES.IN_PLAY);
  });

  test("returnToLandingHub cancels a pending scenario stage before it can resume play", () => {
    vi.useFakeTimers();

    const { actionRef, getSnapshot, safeResetBall, startKickoffRestartRef } = renderMatchSession();

    act(() => {
      actionRef.current.stageE2EScenario("teamTwoAttack");
      actionRef.current.returnToLandingHub();
      vi.advanceTimersByTime(120);
    });

    expect(safeResetBall).not.toHaveBeenCalled();
    expect(startKickoffRestartRef.current).not.toHaveBeenCalled();
    expect(getSnapshot()).toMatchObject({
      gameState: GAME_STATES.IDLE,
      landingScreen: "title",
    });
  });

  test("starting a new match cancels a pending scenario stage", () => {
    vi.useFakeTimers();

    const { actionRef, safeResetBall, startKickoffRestartRef } = renderMatchSession({
      initialState: {
        currentHalf: 1,
        gameState: GAME_STATES.IDLE,
        landingScreen: "title",
        optionsExpanded: false,
      },
    });

    act(() => {
      actionRef.current.stageE2EScenario("teamTwoAttack");
      actionRef.current.handleLandingStartMatch();
      vi.advanceTimersByTime(0);
      vi.advanceTimersByTime(INTRO_CONFIG.DURATION_MS);
    });

    expect(safeResetBall).toHaveBeenCalledWith();
    expect(safeResetBall).not.toHaveBeenCalledWith({
      actorId: "opponent_one",
      attach: true,
    });
    expect(startKickoffRestartRef.current).toHaveBeenCalledTimes(1);
  });

  test("scenario staging clears any in-flight intro timer so kickoff does not fire later", () => {
    vi.useFakeTimers();

    const { actionRef, getSnapshot, startKickoffRestartRef } = renderMatchSession({
      initialState: {
        currentHalf: 1,
        gameState: GAME_STATES.IDLE,
        landingScreen: "title",
        optionsExpanded: false,
      },
    });

    act(() => {
      actionRef.current.handleLandingStartMatch();
      vi.advanceTimersByTime(120);
      actionRef.current.stageE2EScenario("teamTwoPress");
      vi.advanceTimersByTime(INTRO_CONFIG.DURATION_MS + 120);
    });

    expect(startKickoffRestartRef.current).not.toHaveBeenCalled();
    expect(getSnapshot().gameState).toBe(GAME_STATES.IN_PLAY);
  });

  test("returning to landing clears any in-flight intro timer so kickoff does not fire later", () => {
    vi.useFakeTimers();

    const { actionRef, getSnapshot, startKickoffRestartRef } = renderMatchSession({
      initialState: {
        currentHalf: 1,
        gameState: GAME_STATES.IDLE,
        landingScreen: "title",
        optionsExpanded: false,
      },
    });

    act(() => {
      actionRef.current.handleLandingStartMatch();
      vi.advanceTimersByTime(120);
      actionRef.current.returnToLandingHub();
      vi.advanceTimersByTime(INTRO_CONFIG.DURATION_MS + 120);
    });

    expect(startKickoffRestartRef.current).not.toHaveBeenCalled();
    expect(getSnapshot()).toMatchObject({
      gameState: GAME_STATES.IDLE,
      landingScreen: "title",
    });
  });
});
