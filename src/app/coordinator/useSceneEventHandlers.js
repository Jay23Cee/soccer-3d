import { useCallback } from "react";
import { MATCH_EVENT_TYPES } from "../../match/events";
import { RESTART_TYPES } from "../../match/restarts";
import { flipTeamAttackDirections } from "../../match/teamDirections";
import {
  BALL_RESET_DELAY_MS,
  COMBO_CONFIG,
  GAME_STATES,
  GOAL_COOLDOWN_MS,
  MATCH_STATS_CONFIG,
  PLAYER_IDS,
  POWER_PLAY_CONFIG,
  REPLAY_CONFIG,
  TEAM_IDS,
} from "../../config/gameConfig";
import {
  clamp,
  createShotMeterState,
  getOpposingTeamId,
  resolveScoringTeamId,
} from "../appHelpers";

export default function useSceneEventHandlers({
  applyTeamAttackDirections,
  beginHalftimeTransition,
  boostExpireTimeoutRef,
  cameraTelemetryRef,
  cancelForHalftime,
  clearComboState,
  clearCpuAutomationState,
  clearKickoffSequence,
  clearPendingGoalReplayReset,
  clearPlayerInput,
  clearPowerPlayTimers,
  comboExpiresAtRef,
  comboPauseRemainingRef,
  comboStreakRef,
  emitTelemetryEvent,
  gameState,
  goalAssignments,
  goalCooldownUntilRef,
  goalResetTimeoutRef,
  goalkeeperState,
  lastKickoffRef,
  lastPlayerSwitchAtRef,
  nowMs,
  pendingControlTransferRef,
  pendingKickoffRef,
  playerStates,
  possessionState,
  queuePendingGoalReplayReset,
  replayActive,
  replayDirectorRef,
  replayState,
  resetReplayPresentationState,
  safeResetBall,
  setActiveBoost,
  setActivePlayerId,
  setActivePowerZone,
  setBallActionCommand,
  setBallSnapshot,
  setBoostTimeLeftMs,
  setComboMultiplier,
  setComboStreak,
  setComboTimeLeftMs,
  setCurrentHalf,
  setGameState,
  setIsSprintHeld,
  setMatchEvent,
  setPendingRestart,
  setShotMeterState,
  setTackleCommand,
  setTeamOneScore,
  setTeamTwoScore,
  startKickoffRestart,
  teamAttackDirectionsRef,
  triggerCameraNudge,
  triggerOverlayPulse,
  updateMomentum,
}) {
  const handleGoal = useCallback(
    (goalDescriptor) => {
      const canScore = gameState === GAME_STATES.IN_PLAY && !replayActive;
      if (!canScore) {
        return;
      }

      const now = nowMs();
      if (now < goalCooldownUntilRef.current) {
        return;
      }

      goalCooldownUntilRef.current = now + GOAL_COOLDOWN_MS;
      clearCpuAutomationState();
      setPendingRestart(null);
      setGameState(GAME_STATES.GOAL_SCORED);
      const scoringTeamId = resolveScoringTeamId(goalDescriptor, goalAssignments);
      const kickoffTeamId = getOpposingTeamId(scoringTeamId);

      if (scoringTeamId === TEAM_IDS.TEAM_ONE) {
        setTeamOneScore((prev) => prev + 1);
      } else {
        setTeamTwoScore((prev) => prev + 1);
      }

      const telemetryEvent = emitTelemetryEvent(MATCH_EVENT_TYPES.GOAL, { teamId: scoringTeamId });
      setMatchEvent({
        type: MATCH_EVENT_TYPES.GOAL,
        teamName: telemetryEvent.teamName,
        id: telemetryEvent.id,
      });
      updateMomentum(scoringTeamId, MATCH_STATS_CONFIG.MOMENTUM_GOAL_SWING);
      const replayArmed = replayDirectorRef.current.armReplay(
        {
          type: MATCH_EVENT_TYPES.GOAL,
          id: telemetryEvent.id,
        },
        now
      );
      triggerOverlayPulse("goal");
      triggerCameraNudge(1.1);

      if (goalResetTimeoutRef.current) {
        clearTimeout(goalResetTimeoutRef.current);
        goalResetTimeoutRef.current = null;
      }

      if (replayArmed) {
        queuePendingGoalReplayReset(telemetryEvent.id, kickoffTeamId);
        return;
      }

      clearPendingGoalReplayReset();
      goalResetTimeoutRef.current = setTimeout(() => {
        startKickoffRestart(kickoffTeamId);
        goalResetTimeoutRef.current = null;
      }, BALL_RESET_DELAY_MS);
    },
    [
      clearCpuAutomationState,
      clearPendingGoalReplayReset,
      emitTelemetryEvent,
      gameState,
      goalAssignments,
      goalCooldownUntilRef,
      goalResetTimeoutRef,
      nowMs,
      queuePendingGoalReplayReset,
      replayActive,
      replayDirectorRef,
      setGameState,
      setMatchEvent,
      setPendingRestart,
      setTeamOneScore,
      setTeamTwoScore,
      startKickoffRestart,
      triggerCameraNudge,
      triggerOverlayPulse,
      updateMomentum,
    ]
  );

  const handleShotChargeChange = useCallback((nextState) => {
    setShotMeterState(createShotMeterState(nextState));
  }, [setShotMeterState]);

  const handleKickRelease = useCallback(
    (kickRelease) => {
      if (!kickRelease?.isPerfect) {
        return;
      }

      setMatchEvent({
        type: "perfect_shot",
        id: `perfect-${Date.now()}`,
      });
      triggerOverlayPulse("kick");
      triggerCameraNudge(0.75);
    },
    [setMatchEvent, triggerCameraNudge, triggerOverlayPulse]
  );

  const handleBallSnapshot = useCallback(
    (snapshot) => {
      setBallSnapshot(snapshot);
      if (gameState === GAME_STATES.ENDED) {
        return;
      }

      replayDirectorRef.current.pushFrame({
        timestampMs: snapshot.timestampMs,
        ball: snapshot,
        players: PLAYER_IDS.map((playerId) => ({
          playerId,
          position: [...(playerStates[playerId]?.position || [0, 0, 0])],
          rotation: [...(playerStates[playerId]?.rotation || [0, 0, 0])],
        })),
        keepers: [goalkeeperState.teamOne, goalkeeperState.teamTwo].map((keeper) => ({
          teamId: keeper.teamId,
          position: [...keeper.position],
          rotation: [...keeper.rotation],
        })),
        cameraTarget: [...cameraTelemetryRef.current.target],
      });
    },
    [
      cameraTelemetryRef,
      gameState,
      goalkeeperState.teamOne,
      goalkeeperState.teamTwo,
      playerStates,
      replayDirectorRef,
      setBallSnapshot,
    ]
  );

  const handleBallActionResolved = useCallback(
    (resolution) => {
      setBallActionCommand((current) => (current?.id === resolution?.id ? null : current));
      if (
        resolution?.accepted &&
        resolution.type === "pass" &&
        resolution.targetPlayerId &&
        pendingControlTransferRef.current?.commandId === resolution.id
      ) {
        setActivePlayerId(resolution.targetPlayerId);
        lastPlayerSwitchAtRef.current = nowMs();
      }

      if (pendingControlTransferRef.current?.commandId === resolution?.id) {
        pendingControlTransferRef.current = null;
      }

      if (pendingKickoffRef.current?.commandId === resolution?.id) {
        const pendingRestartResolution = pendingKickoffRef.current;
        setPendingRestart((current) =>
          current?.id === pendingRestartResolution.restartId
            ? {
                ...current,
                commandId: resolution.id,
                status: resolution.accepted ? "completed" : "failed",
              }
            : current
        );

        lastKickoffRef.current =
          pendingRestartResolution.type === RESTART_TYPES.KICKOFF &&
          lastKickoffRef.current &&
          lastKickoffRef.current.id === pendingRestartResolution.restartId
            ? {
                ...lastKickoffRef.current,
                commandId: resolution.id,
                status: resolution.accepted ? "completed" : "failed",
              }
            : lastKickoffRef.current;
        pendingKickoffRef.current = null;
        if (!resolution?.accepted) {
          safeResetBall();
        }
        setGameState((current) =>
          current === GAME_STATES.ENDED ? GAME_STATES.ENDED : GAME_STATES.IN_PLAY
        );
      }
    },
    [
      lastKickoffRef,
      lastPlayerSwitchAtRef,
      nowMs,
      pendingControlTransferRef,
      pendingKickoffRef,
      safeResetBall,
      setActivePlayerId,
      setBallActionCommand,
      setGameState,
      setPendingRestart,
    ]
  );

  const handleTackleResolved = useCallback((resolution) => {
    setTackleCommand((current) => (current?.id === resolution?.id ? null : current));
  }, [setTackleCommand]);

  const handlePowerZoneEnter = useCallback(
    (zone) => {
      if (gameState !== GAME_STATES.IN_PLAY) {
        return;
      }

      const config = POWER_PLAY_CONFIG.TYPES[zone.type];
      if (!config) {
        return;
      }

      const capturedAt = nowMs();
      const comboWindowActive = comboExpiresAtRef.current > capturedAt && comboStreakRef.current > 0;
      const nextComboStreak = comboWindowActive
        ? Math.min(comboStreakRef.current + 1, COMBO_CONFIG.MAX_STREAK)
        : 1;
      const nextComboMultiplier = clamp(
        1 + nextComboStreak * COMBO_CONFIG.STEP_MULTIPLIER,
        1,
        COMBO_CONFIG.MAX_MULTIPLIER
      );

      comboStreakRef.current = nextComboStreak;
      comboExpiresAtRef.current = capturedAt + COMBO_CONFIG.WINDOW_MS;
      comboPauseRemainingRef.current = 0;

      setComboStreak(nextComboStreak);
      setComboMultiplier(nextComboMultiplier);
      setComboTimeLeftMs(COMBO_CONFIG.WINDOW_MS);
      setActivePowerZone((current) => (current?.id === zone.id ? null : current));

      const expiresAt = capturedAt + POWER_PLAY_CONFIG.BOOST_DURATION_MS;
      setActiveBoost({
        type: zone.type,
        label: config.label,
        color: config.color,
        expiresAt,
      });

      if (boostExpireTimeoutRef.current) {
        clearTimeout(boostExpireTimeoutRef.current);
      }

      boostExpireTimeoutRef.current = setTimeout(() => {
        setActiveBoost(null);
      }, POWER_PLAY_CONFIG.BOOST_DURATION_MS);

      const telemetryEvent = emitTelemetryEvent(MATCH_EVENT_TYPES.POWER_PLAY, {
        teamId: possessionState?.teamId || null,
        label: config.label,
      });
      setMatchEvent({
        type: MATCH_EVENT_TYPES.BOOST,
        label: config.label,
        comboMultiplier: nextComboMultiplier,
        id: telemetryEvent.id,
      });
      triggerOverlayPulse("boost");
      triggerCameraNudge(0.95);
    },
    [
      boostExpireTimeoutRef,
      comboExpiresAtRef,
      comboPauseRemainingRef,
      comboStreakRef,
      emitTelemetryEvent,
      gameState,
      nowMs,
      possessionState?.teamId,
      setActiveBoost,
      setActivePowerZone,
      setComboMultiplier,
      setComboStreak,
      setComboTimeLeftMs,
      setMatchEvent,
      triggerCameraNudge,
      triggerOverlayPulse,
    ]
  );

  const handleFullTimeReached = useCallback(() => {
    setGameState(GAME_STATES.ENDED);
  }, [setGameState]);

  const handleHalftimeBoundary = useCallback(() => {
    if (gameState === GAME_STATES.ENDED || gameState === GAME_STATES.HALFTIME) {
      return;
    }

    const interruptedReplay = replayActive || replayState.mode === REPLAY_CONFIG.STATE.ARMED;
    if (interruptedReplay) {
      cancelForHalftime();
    }

    resetReplayPresentationState();

    clearKickoffSequence();
    clearCpuAutomationState();
    clearPlayerInput();
    setIsSprintHeld(false);
    clearComboState();
    clearPowerPlayTimers();
    setActivePowerZone(null);
    setActiveBoost(null);
    setBoostTimeLeftMs(0);
    setShotMeterState(createShotMeterState());
    const telemetryEvent = emitTelemetryEvent(MATCH_EVENT_TYPES.HALFTIME);
    setMatchEvent({
      type: MATCH_EVENT_TYPES.HALFTIME,
      id: telemetryEvent.id,
    });
    setGameState(GAME_STATES.HALFTIME);
    beginHalftimeTransition({
      interruptedReplay,
      onComplete: () => {
        const nextTeamAttackDirections = flipTeamAttackDirections(teamAttackDirectionsRef.current);
        setCurrentHalf(2);
        applyTeamAttackDirections(nextTeamAttackDirections);
        startKickoffRestart(TEAM_IDS.TEAM_TWO, 0, nextTeamAttackDirections);
      },
    });
  }, [
    applyTeamAttackDirections,
    beginHalftimeTransition,
    cancelForHalftime,
    clearComboState,
    clearCpuAutomationState,
    clearKickoffSequence,
    clearPlayerInput,
    clearPowerPlayTimers,
    emitTelemetryEvent,
    gameState,
    replayActive,
    replayState.mode,
    resetReplayPresentationState,
    setActiveBoost,
    setActivePowerZone,
    setBoostTimeLeftMs,
    setCurrentHalf,
    setGameState,
    setIsSprintHeld,
    setMatchEvent,
    setShotMeterState,
    startKickoffRestart,
    teamAttackDirectionsRef,
  ]);

  return {
    handleBallActionResolved,
    handleBallSnapshot,
    handleFullTimeReached,
    handleGoal,
    handleHalftimeBoundary,
    handleKickRelease,
    handlePowerZoneEnter,
    handleShotChargeChange,
    handleTackleResolved,
  };
}
