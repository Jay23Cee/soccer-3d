import { useCallback, useEffect, useRef } from "react";
import {
  createStartStingAudio,
  playStartSting,
  stopStartSting,
} from "../audio/startSting";
import {
  CAMERA_CONFIG,
  GAME_STATES,
  INTRO_CONFIG,
  MATCH_DURATION_SECONDS,
  OUTFIELD_ROSTER,
  REPLAY_CONFIG,
  TEAM_IDS,
  TEAM_ONE_PLAYER_IDS,
} from "../config/gameConfig";
import {
  createInitialCameraState,
  createInitialGoalkeeperStates,
  createInitialOutfieldAiStates,
  createInitialReplayState,
  createInitialPlayerStates,
  createScenarioGoalkeeperState,
  createScenarioPlayerStates,
  createShotMeterState,
  nowMs as defaultNowMs,
} from "../app/appHelpers";
import {
  createInitialTeamAttackDirections,
  createOutfieldRosterForAttackDirections,
} from "../match/teamDirections";
import { createReplayDirector } from "../replay/ReplayDirector";

const LANDING_SCREENS = {
  TITLE: "title",
  MENU: "menu",
};

const RESET_REASONS = {
  NEW_MATCH: "new_match",
  RETURN_TO_LANDING: "return_to_landing",
  SCENARIO_STAGE: "scenario_stage",
  HALFTIME_TRANSITION: "halftime_transition",
  FULL_TIME_ENTRY: "full_time_entry",
};

// These semantics are internal documentation for every reset reason. Only the first
// three are executed inside this hook, while halftime/full-time are coordinator-owned.
const RESET_REASON_BEHAVIOR = {
  [RESET_REASONS.NEW_MATCH]: {
    preserveArchivedReplays: false,
    preserveScoreClock: false,
  },
  [RESET_REASONS.RETURN_TO_LANDING]: {
    preserveArchivedReplays: false,
    preserveScoreClock: false,
  },
  [RESET_REASONS.SCENARIO_STAGE]: {
    preserveArchivedReplays: false,
    preserveScoreClock: false,
  },
  [RESET_REASONS.HALFTIME_TRANSITION]: {
    preserveArchivedReplays: true,
    preserveScoreClock: true,
  },
  [RESET_REASONS.FULL_TIME_ENTRY]: {
    preserveArchivedReplays: true,
    preserveScoreClock: true,
  },
};

const SCENARIO_STAGE_DELAY_MS = 30;

const E2E_SCENARIO_FACTORIES = {
  teamTwoAttack: () => ({
    activePlayerId: TEAM_ONE_PLAYER_IDS[0],
    playerStates: createScenarioPlayerStates({
      player_one: {
        position: [-12, 0, 48],
        rotation: [0, Math.PI, 0],
      },
      player_two: {
        position: [10, 0, 42],
        rotation: [0, Math.PI, 0],
      },
      opponent_one: {
        position: [6, 0, 73.5],
        rotation: [0, 0.03, 0],
      },
      opponent_two: {
        position: [13, 0, 60],
        rotation: [0, -0.05, 0],
      },
    }),
    goalkeeperState: createScenarioGoalkeeperState({
      teamOne: {
        position: [-19, 0, 72.5],
        rotation: [0, Math.PI, 0],
      },
    }),
    ballReset: {
      attach: true,
      actorId: "opponent_one",
    },
  }),
  teamTwoTackle: () => ({
    activePlayerId: TEAM_ONE_PLAYER_IDS[0],
    playerStates: createScenarioPlayerStates({
      player_one: {
        position: [1.9, 0, 9.5],
        rotation: [0, -1.87, 0],
      },
      player_two: {
        position: [8, 0, 18],
        rotation: [0, Math.PI, 0],
      },
      opponent_one: {
        position: [0, 0, 8.9],
        rotation: [0, 0, 0],
      },
      opponent_two: {
        position: [-7, 0, 4.8],
        rotation: [0, 0.18, 0],
      },
    }),
    ballReset: {
      attach: true,
      actorId: "opponent_one",
    },
  }),
  teamTwoPress: () => ({
    activePlayerId: TEAM_ONE_PLAYER_IDS[0],
    playerStates: createScenarioPlayerStates({
      player_one: {
        position: [0, 0, 10],
        rotation: [0, Math.PI, 0],
      },
      player_two: {
        position: [10, 0, 16],
        rotation: [0, Math.PI, 0],
      },
      opponent_one: {
        position: [1, 0, 9.4],
        rotation: [0, 0, 0],
      },
      opponent_two: {
        position: [-3.2, 0, 8.8],
        rotation: [0, 0, 0],
      },
    }),
    ballReset: {
      attach: true,
      actorId: "player_one",
    },
  }),
  teamOneCarry: () => ({
    activePlayerId: TEAM_ONE_PLAYER_IDS[0],
    playerStates: createScenarioPlayerStates({
      player_one: {
        position: [0, 0, 6],
        rotation: [0, 0, 0],
      },
      player_two: {
        position: [12, 0, 18],
        rotation: [0, 0.2, 0],
      },
      opponent_one: {
        position: [-6, 0, 28],
        rotation: [0, Math.PI, 0],
      },
      opponent_two: {
        position: [8, 0, 34],
        rotation: [0, Math.PI, 0],
      },
    }),
    ballReset: {
      attach: true,
      actorId: "player_one",
    },
  }),
  teamOneOffsidePass: () => ({
    activePlayerId: TEAM_ONE_PLAYER_IDS[0],
    playerStates: createScenarioPlayerStates({
      player_one: {
        position: [-4, 0, -8],
        rotation: [0, 0, 0],
      },
      player_two: {
        position: [5, 0, -42],
        rotation: [0, 0.1, 0],
      },
      opponent_one: {
        position: [-8, 0, -28],
        rotation: [0, Math.PI, 0],
      },
      opponent_two: {
        position: [10, 0, -30],
        rotation: [0, Math.PI, 0],
      },
    }),
    ballReset: {
      attach: true,
      actorId: "player_one",
    },
  }),
  teamOneKeeperCatch: () => ({
    activePlayerId: TEAM_ONE_PLAYER_IDS[1],
    playerStates: createScenarioPlayerStates({
      player_one: {
        position: [-16, 0, 18],
        rotation: [0, Math.PI, 0],
      },
      player_two: {
        position: [14, 0, 12],
        rotation: [0, Math.PI, 0],
      },
      opponent_one: {
        position: [-8, 0, 54],
        rotation: [0, 0, 0],
      },
      opponent_two: {
        position: [10, 0, 48],
        rotation: [0, 0, 0],
      },
    }),
    goalkeeperState: createScenarioGoalkeeperState({
      teamOne: {
        position: [3, 0, 64],
        rotation: [0, Math.PI, 0],
      },
    }),
    ballReset: {
      attach: true,
      actorId: "keeper-team-one",
    },
  }),
};

export default function useMatchSession({
  aiLastUpdateAtRef,
  boostExpireTimeoutRef,
  cameraPovMode,
  clearComboState,
  clearCpuAutomationState,
  clearPlayerInput,
  goalResetTimeoutRef,
  goalkeeperLastUpdateAtRef,
  halftimeTriggeredRef,
  kickoffCommandTimeoutRef,
  keeperPuntSequenceRef,
  lastKickoffRef,
  lastPlayerSwitchAtRef,
  lastPossessionTickAtRef,
  nowMs = defaultNowMs,
  pendingControlTransferRef,
  pendingKickoffRef,
  powerZoneExpireTimeoutRef,
  powerZoneSpawnTimeoutRef,
  replayActive,
  replayDirectorRef,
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
  setBallActionCommand,
  setBoostTimeLeftMs,
  setCameraNudge,
  setCameraState,
  setCurrentHalf,
  setGameState,
  setGoalkeeperState,
  setIntroProgress,
  setIsSprintHeld,
  setLandingScreen,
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
}) {
  const introTimeoutRef = useRef(null);
  const introIntervalRef = useRef(null);
  const introStartMsRef = useRef(0);
  const kickoffBallResetTimeoutRef = useRef(null);
  const scenarioApplyTimeoutRef = useRef(null);
  const scenarioResumeTimeoutRef = useRef(null);
  const startStingAudioRef = useRef(null);
  const stopStartStingRef = useRef(() => {});

  const clearIntroTimers = useCallback(() => {
    if (kickoffBallResetTimeoutRef.current) {
      clearTimeout(kickoffBallResetTimeoutRef.current);
      kickoffBallResetTimeoutRef.current = null;
    }

    if (introTimeoutRef.current) {
      clearTimeout(introTimeoutRef.current);
      introTimeoutRef.current = null;
    }

    if (introIntervalRef.current) {
      clearInterval(introIntervalRef.current);
      introIntervalRef.current = null;
    }
  }, []);

  const clearScenarioTimers = useCallback(() => {
    if (scenarioApplyTimeoutRef.current) {
      clearTimeout(scenarioApplyTimeoutRef.current);
      scenarioApplyTimeoutRef.current = null;
    }

    if (scenarioResumeTimeoutRef.current) {
      clearTimeout(scenarioResumeTimeoutRef.current);
      scenarioResumeTimeoutRef.current = null;
    }
  }, []);

  const clearPowerPlayTimers = useCallback(() => {
    if (powerZoneSpawnTimeoutRef.current) {
      clearTimeout(powerZoneSpawnTimeoutRef.current);
      powerZoneSpawnTimeoutRef.current = null;
    }

    if (powerZoneExpireTimeoutRef.current) {
      clearTimeout(powerZoneExpireTimeoutRef.current);
      powerZoneExpireTimeoutRef.current = null;
    }

    if (boostExpireTimeoutRef.current) {
      clearTimeout(boostExpireTimeoutRef.current);
      boostExpireTimeoutRef.current = null;
    }
  }, [boostExpireTimeoutRef, powerZoneExpireTimeoutRef, powerZoneSpawnTimeoutRef]);

  const clearGoalResetTimer = useCallback(() => {
    if (goalResetTimeoutRef.current) {
      clearTimeout(goalResetTimeoutRef.current);
      goalResetTimeoutRef.current = null;
    }
  }, [goalResetTimeoutRef]);

  const stopLandingSting = useCallback(() => {
    stopStartStingRef.current?.();
    stopStartStingRef.current = () => {};

    if (startStingAudioRef.current) {
      stopStartSting(startStingAudioRef.current);
    }
  }, []);

  const triggerLandingSting = useCallback(() => {
    if (!soundEnabled) {
      stopLandingSting();
      return;
    }

    if (!startStingAudioRef.current) {
      startStingAudioRef.current = createStartStingAudio();
    }

    if (!startStingAudioRef.current) {
      return;
    }

    stopStartStingRef.current?.();
    stopStartStingRef.current = playStartSting(startStingAudioRef.current);
  }, [soundEnabled, stopLandingSting]);

  const resetPlayers = useCallback(
    (nextTeamAttackDirections = createInitialTeamAttackDirections()) => {
      clearPlayerInput();
      setIsSprintHeld(false);
      setActivePlayerId(TEAM_ONE_PLAYER_IDS[0]);
      setPlayerStates(createInitialPlayerStates(nextTeamAttackDirections));
      pendingControlTransferRef.current = null;
      lastPlayerSwitchAtRef.current = 0;
      resetActionCooldowns();
    },
    [
      clearPlayerInput,
      lastPlayerSwitchAtRef,
      pendingControlTransferRef,
      resetActionCooldowns,
      setActivePlayerId,
      setIsSprintHeld,
      setPlayerStates,
    ]
  );

  const clearKickoffSequence = useCallback(() => {
    if (kickoffCommandTimeoutRef.current) {
      clearTimeout(kickoffCommandTimeoutRef.current);
      kickoffCommandTimeoutRef.current = null;
    }

    pendingKickoffRef.current = null;
    keeperPuntSequenceRef.current = null;
    setPendingRestart(null);
  }, [kickoffCommandTimeoutRef, keeperPuntSequenceRef, pendingKickoffRef, setPendingRestart]);

  const buildInitialRuntimeState = useCallback(
    (nextTeamAttackDirections, cameraMode) => ({
      cameraState: {
        ...createInitialCameraState(),
        mode: cameraMode,
      },
      goalkeeperState: createInitialGoalkeeperStates(nextTeamAttackDirections),
      outfieldAiStates: createInitialOutfieldAiStates(
        createOutfieldRosterForAttackDirections(OUTFIELD_ROSTER, nextTeamAttackDirections)
      ),
    }),
    []
  );

  const applyResetTransaction = useCallback(
    (
      reason,
      {
        cameraMode,
        nextGameState,
        nextLandingScreen = LANDING_SCREENS.TITLE,
        nextTeamAttackDirections = createInitialTeamAttackDirections(),
        teamResetMode = "match_start",
      } = {}
    ) => {
      const behavior = RESET_REASON_BEHAVIOR[reason] || RESET_REASON_BEHAVIOR[RESET_REASONS.NEW_MATCH];
      const initialRuntimeState = buildInitialRuntimeState(nextTeamAttackDirections, cameraMode);

      clearIntroTimers();
      clearScenarioTimers();
      clearPowerPlayTimers();
      clearKickoffSequence();
      clearGoalResetTimer();
      clearComboState();
      clearCpuAutomationState();

      if (!behavior.preserveScoreClock) {
        setTeamOneScore(0);
        setTeamTwoScore(0);
        setTimeLeft(MATCH_DURATION_SECONDS);
      }

      lastKickoffRef.current = null;
      setCurrentHalf(1);
      setLandingScreen(nextLandingScreen);
      setOptionsExpanded(false);
      setActivePowerZone(null);
      setActiveBoost(null);
      setBoostTimeLeftMs(0);
      resetMatchEvents();
      setShotMeterState(createShotMeterState());
      setOutfieldAiStates(initialRuntimeState.outfieldAiStates);
      setGoalkeeperState(initialRuntimeState.goalkeeperState);
      setCameraState(initialRuntimeState.cameraState);
      resetReplayPresentationStateRef.current?.();
      replayDirectorRef.current = createReplayDirector();
      setReplayState(createInitialReplayState(REPLAY_CONFIG));
      setReplayFrame(null);
      setBallActionCommand(null);
      setTackleCommand(null);
      resetPresentationFlow();
      setIntroProgress(0);
      setGameState(nextGameState);
      setOverlayPulseType(null);
      setCameraNudge([0, 0, 0]);
      halftimeTriggeredRef.current = false;
      aiLastUpdateAtRef.current = 0;
      goalkeeperLastUpdateAtRef.current = 0;
      lastPossessionTickAtRef.current = nowMs();

      if (teamResetMode === "scenario") {
        resetTeamStateForScenario({
          nextTeamAttackDirections,
        });
      } else {
        resetTeamStateForMatchStart(nextTeamAttackDirections);
      }

      resetPlayers(nextTeamAttackDirections);

      return {
        behavior,
        nextTeamAttackDirections,
      };
    },
    [
      aiLastUpdateAtRef,
      buildInitialRuntimeState,
      clearComboState,
      clearCpuAutomationState,
      clearGoalResetTimer,
      clearIntroTimers,
      clearKickoffSequence,
      clearPowerPlayTimers,
      clearScenarioTimers,
      goalkeeperLastUpdateAtRef,
      halftimeTriggeredRef,
      lastKickoffRef,
      lastPossessionTickAtRef,
      nowMs,
      replayDirectorRef,
      resetMatchEvents,
      resetPlayers,
      resetPresentationFlow,
      resetReplayPresentationStateRef,
      resetTeamStateForMatchStart,
      resetTeamStateForScenario,
      setActiveBoost,
      setActivePowerZone,
      setBallActionCommand,
      setBoostTimeLeftMs,
      setCameraNudge,
      setCameraState,
      setCurrentHalf,
      setGameState,
      setGoalkeeperState,
      setIntroProgress,
      setLandingScreen,
      setOptionsExpanded,
      setOutfieldAiStates,
      setOverlayPulseType,
      setReplayFrame,
      setReplayState,
      setShotMeterState,
      setTackleCommand,
      setTeamOneScore,
      setTeamTwoScore,
      setTimeLeft,
    ]
  );

  const returnToLandingHub = useCallback(() => {
    stopLandingSting();
    applyResetTransaction(RESET_REASONS.RETURN_TO_LANDING, {
      cameraMode: CAMERA_CONFIG.MODES.LANDING_HERO,
      nextGameState: GAME_STATES.IDLE,
    });
  }, [applyResetTransaction, stopLandingSting]);

  const startMatch = useCallback(() => {
    const { nextTeamAttackDirections } = applyResetTransaction(RESET_REASONS.NEW_MATCH, {
      cameraMode: cameraPovMode,
      nextGameState: GAME_STATES.INTRO,
    });

    kickoffBallResetTimeoutRef.current = setTimeout(() => {
      kickoffBallResetTimeoutRef.current = null;
      safeResetBall();
    }, 0);

    introStartMsRef.current = nowMs();
    introIntervalRef.current = setInterval(() => {
      const elapsed = nowMs() - introStartMsRef.current;
      setIntroProgress(Math.min(1, elapsed / INTRO_CONFIG.DURATION_MS));
    }, 50);

    introTimeoutRef.current = setTimeout(() => {
      clearIntroTimers();
      setIntroProgress(1);
      startKickoffRestartRef.current?.(TEAM_IDS.TEAM_ONE, 0, nextTeamAttackDirections);
    }, INTRO_CONFIG.DURATION_MS);
  }, [
    applyResetTransaction,
    cameraPovMode,
    clearIntroTimers,
    nowMs,
    safeResetBall,
    setIntroProgress,
    startKickoffRestartRef,
  ]);

  const handleLandingStartMatch = useCallback(() => {
    triggerLandingSting();
    startMatch();
  }, [startMatch, triggerLandingSting]);

  const skipIntro = useCallback(() => {
    if (replayActive) {
      return;
    }

    clearIntroTimers();
    setIntroProgress(1);
    startKickoffRestartRef.current?.(
      TEAM_IDS.TEAM_ONE,
      0,
      createInitialTeamAttackDirections()
    );
  }, [clearIntroTimers, replayActive, setIntroProgress, startKickoffRestartRef]);

  const togglePause = useCallback(() => {
    setGameState((current) => {
      if (replayActive) {
        return current;
      }

      if (current === GAME_STATES.IN_PLAY) {
        clearCpuAutomationState();
        return GAME_STATES.PAUSED;
      }

      if (current === GAME_STATES.PAUSED) {
        clearCpuAutomationState();
        return GAME_STATES.IN_PLAY;
      }

      return current;
    });
  }, [clearCpuAutomationState, replayActive, setGameState]);

  const stageE2EScenario = useCallback(
    (scenarioName) => {
      const scenarioFactory = E2E_SCENARIO_FACTORIES[scenarioName];
      if (!scenarioFactory) {
        return false;
      }

      const selectedScenario = scenarioFactory();
      const { nextTeamAttackDirections } = applyResetTransaction(RESET_REASONS.SCENARIO_STAGE, {
        cameraMode: cameraPovMode,
        nextGameState: GAME_STATES.PAUSED,
        teamResetMode: "scenario",
      });

      scenarioApplyTimeoutRef.current = setTimeout(() => {
        scenarioApplyTimeoutRef.current = null;
        setActivePlayerId(selectedScenario.activePlayerId);
        setPlayerStates(selectedScenario.playerStates);
        setGoalkeeperState(
          selectedScenario.goalkeeperState || createInitialGoalkeeperStates(nextTeamAttackDirections)
        );

        scenarioResumeTimeoutRef.current = setTimeout(() => {
          scenarioResumeTimeoutRef.current = null;
          safeResetBall(selectedScenario.ballReset);
          setGameState(GAME_STATES.IN_PLAY);
        }, SCENARIO_STAGE_DELAY_MS);
      }, SCENARIO_STAGE_DELAY_MS);

      return true;
    },
    [
      applyResetTransaction,
      cameraPovMode,
      safeResetBall,
      setActivePlayerId,
      setGameState,
      setGoalkeeperState,
      setPlayerStates,
    ]
  );

  useEffect(() => {
    if (!soundEnabled) {
      stopLandingSting();
    }
  }, [soundEnabled, stopLandingSting]);

  useEffect(
    () => () => {
      clearIntroTimers();
      clearScenarioTimers();
      clearPowerPlayTimers();
      clearKickoffSequence();
      clearGoalResetTimer();
      clearPlayerInput();
      stopLandingSting();
    },
    [
      clearGoalResetTimer,
      clearIntroTimers,
      clearKickoffSequence,
      clearPlayerInput,
      clearPowerPlayTimers,
      clearScenarioTimers,
      stopLandingSting,
    ]
  );

  return {
    clearKickoffSequence,
    clearPowerPlayTimers,
    handleLandingStartMatch,
    resetPlayers,
    returnToLandingHub,
    skipIntro,
    stageE2EScenario,
    togglePause,
  };
}
