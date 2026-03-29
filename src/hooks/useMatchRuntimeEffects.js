import { useEffect, useRef } from "react";
import {
  bindMediaQueryListener,
  clamp,
  createShotMeterState,
  detectQualityMode,
  GOALKEEPER_PROFILES_BY_PLAYER_ID,
  interpolateVector,
  lerp,
} from "../app/appHelpers";
import { detectRuntimePolicy } from "../runtime/runtimePolicy";
import { buildRestartPassCommand } from "../input/playerCommands";
import {
  COMBO_CONFIG,
  GAME_STATES,
  GOALKEEPER_CONFIG,
  MATCH_STATS_CONFIG,
  PLAYER_IDS,
  TEAM_IDS,
} from "../config/gameConfig";
import { MATCH_EVENT_TYPES } from "../match/events";
import { RESTART_TYPES } from "../match/restarts";

export default function useMatchRuntimeEffects({
  ballSnapshot,
  clearComboState,
  comboExpiresAtRef,
  comboPauseRemainingRef,
  comboStreak,
  emitTelemetryEvent,
  gameState,
  keeperPuntSequenceRef,
  nowMs,
  pendingKickoffRef,
  pendingRestart,
  possessionState,
  replayActive,
  replayDirectorRef,
  resetReplayPresentationState,
  inputModeOverride,
  setActiveBoost,
  setActivePowerZone,
  setBallActionCommand,
  setComboTimeLeftMs,
  setGoalkeeperState,
  setMatchEvent,
  setMatchStats,
  setPendingRestart,
  setPlayerStates,
  setPrefersReducedMotion,
  setQualityMode,
  setResolvedRuntimePolicy,
  setShotMeterState,
  startKeeperPuntRestart,
}) {
  const previousGameStateRef = useRef(gameState);

  useEffect(() => {
    const restartBusy =
      pendingRestart &&
      pendingRestart.status !== "completed" &&
      pendingRestart.status !== "failed";

    if (
      gameState !== GAME_STATES.IN_PLAY ||
      replayActive ||
      restartBusy ||
      ballSnapshot?.mode !== "attached" ||
      !possessionState?.teamId ||
      !possessionState?.playerId
    ) {
      return;
    }

    const keeperProfile = GOALKEEPER_PROFILES_BY_PLAYER_ID[possessionState.playerId];
    if (
      !keeperProfile ||
      ballSnapshot?.possession?.teamId !== possessionState.teamId ||
      ballSnapshot?.possession?.playerId !== possessionState.playerId
    ) {
      return;
    }

    startKeeperPuntRestart(possessionState.teamId, possessionState.playerId);
  }, [
    ballSnapshot?.mode,
    ballSnapshot?.possession?.playerId,
    ballSnapshot?.possession?.teamId,
    gameState,
    pendingRestart,
    possessionState?.playerId,
    possessionState?.teamId,
    replayActive,
    startKeeperPuntRestart,
  ]);

  useEffect(() => {
    if (
      pendingRestart?.type !== RESTART_TYPES.KEEPER_PUNT ||
      pendingRestart.status !== "staged" ||
      !keeperPuntSequenceRef.current
    ) {
      return undefined;
    }

    const sequenceId = pendingRestart.id;
    const totalHoldMs = Math.max(1, GOALKEEPER_CONFIG.RESTART_HOLD_MS);
    let launched = false;

    const applySequenceFrame = () => {
      const sequence = keeperPuntSequenceRef.current;
      if (!sequence || sequence.id !== sequenceId) {
        return;
      }

      const now = nowMs();
      const progress = clamp((now - sequence.startedAtMs) / totalHoldMs, 0, 1);

      setPlayerStates((currentStates) => {
        const nextStates = { ...currentStates };

        PLAYER_IDS.forEach((playerId) => {
          const originState = sequence.originPlayerStates[playerId];
          const targetState = sequence.targetPlayerStates[playerId] || currentStates[playerId];
          const currentState = currentStates[playerId] || targetState || originState;

          if (!originState || !targetState || !currentState) {
            return;
          }

          nextStates[playerId] = {
            ...currentState,
            ...targetState,
            position: interpolateVector(originState.position, targetState.position, progress),
            rotation: interpolateVector(originState.rotation, targetState.rotation, progress),
          };
        });

        return nextStates;
      });
      setGoalkeeperState(sequence.targetGoalkeeperStates);
      setPendingRestart((current) =>
        current?.id === sequenceId && Math.abs((current.progress || 0) - progress) > 0.0001
          ? { ...current, progress }
          : current
      );

      if (launched || now < sequence.holdUntilMs) {
        return;
      }

      launched = true;
      const restartSetup = sequence.restartSetup;
      const command = buildRestartPassCommand({
        type: RESTART_TYPES.KEEPER_PUNT,
        actorId: sequence.keeperPlayerId,
        receiverId: restartSetup.receiverId,
        receiverPosition: restartSetup.receiverPosition,
        targetPosition: restartSetup.receiverPosition,
        nowMs: now,
        teamId: sequence.teamId,
        actionType: "clear",
        power: 1.3,
      });

      pendingKickoffRef.current = {
        commandId: command.id,
        restartId: sequenceId,
        type: RESTART_TYPES.KEEPER_PUNT,
        teamId: sequence.teamId,
      };
      setPlayerStates(restartSetup.playerStates);
      setPendingRestart((current) =>
        current?.id === sequenceId
          ? {
              ...current,
              progress: 1,
              commandId: command.id,
              status: "launched",
            }
          : current
      );
      emitTelemetryEvent(MATCH_EVENT_TYPES.KEEPER_PUNT, { teamId: sequence.teamId });
      setBallActionCommand(command);
    };

    applySequenceFrame();
    const timer = setInterval(applySequenceFrame, 16);

    return () => {
      clearInterval(timer);
    };
  }, [
    emitTelemetryEvent,
    keeperPuntSequenceRef,
    nowMs,
    pendingKickoffRef,
    pendingRestart?.id,
    pendingRestart?.status,
    pendingRestart?.type,
    setBallActionCommand,
    setGoalkeeperState,
    setPendingRestart,
    setPlayerStates,
  ]);

  useEffect(() => {
    if (gameState !== GAME_STATES.IN_PLAY || replayActive) {
      return undefined;
    }

    const timer = setInterval(() => {
      setMatchStats((previousStats) => {
        const teamOneTarget =
          possessionState?.teamId === TEAM_IDS.TEAM_ONE
            ? 0.72
            : possessionState?.teamId === TEAM_IDS.TEAM_TWO
              ? 0.28
              : 0.5;
        const nextTeamOnePossession = clamp(
          lerp(previousStats.possession.teamOne, teamOneTarget, 0.08),
          0.06,
          0.94
        );
        const nextMomentum = lerp(
          previousStats.momentum,
          0,
          MATCH_STATS_CONFIG.MOMENTUM_DECAY_PER_TICK
        );

        return {
          ...previousStats,
          momentum: nextMomentum,
          possession: {
            teamOne: nextTeamOnePossession,
            teamTwo: 1 - nextTeamOnePossession,
          },
        };
      });
    }, 250);

    return () => clearInterval(timer);
  }, [gameState, possessionState?.teamId, replayActive, setMatchStats]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const updateViewportPolicies = () => {
      setQualityMode(detectQualityMode());
      setResolvedRuntimePolicy?.(
        detectRuntimePolicy({
          inputModeOverride,
        })
      );
    };

    const updateMotionPreference = (event) => {
      if (event?.matches !== undefined) {
        setPrefersReducedMotion(event.matches);
        return;
      }

      if (typeof window.matchMedia === "function") {
        setPrefersReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      }
    };

    updateViewportPolicies();
    updateMotionPreference();

    const cleanupCallbacks = [];
    if (typeof window.matchMedia === "function") {
      const coarseQuery = window.matchMedia("(pointer: coarse)");
      const anyCoarseQuery = window.matchMedia("(any-pointer: coarse)");
      const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      cleanupCallbacks.push(bindMediaQueryListener(coarseQuery, updateViewportPolicies));
      cleanupCallbacks.push(bindMediaQueryListener(anyCoarseQuery, updateViewportPolicies));
      cleanupCallbacks.push(bindMediaQueryListener(motionQuery, updateMotionPreference));
    }

    window.addEventListener("resize", updateViewportPolicies);

    return () => {
      window.removeEventListener("resize", updateViewportPolicies);
      cleanupCallbacks.forEach((cleanup) => cleanup());
    };
  }, [inputModeOverride, setPrefersReducedMotion, setQualityMode, setResolvedRuntimePolicy]);

  useEffect(() => {
    if (gameState === GAME_STATES.ENDED && previousGameStateRef.current !== GAME_STATES.ENDED) {
      const telemetryEvent = emitTelemetryEvent(MATCH_EVENT_TYPES.END);
      resetReplayPresentationState();
      replayDirectorRef.current.clearLiveBuffer();
      setMatchEvent({
        type: MATCH_EVENT_TYPES.END,
        id: telemetryEvent.id,
      });
      clearComboState();
      setShotMeterState(createShotMeterState());
      setActiveBoost(null);
      setActivePowerZone(null);
    }

    previousGameStateRef.current = gameState;
  }, [
    clearComboState,
    emitTelemetryEvent,
    gameState,
    replayDirectorRef,
    resetReplayPresentationState,
    setActiveBoost,
    setActivePowerZone,
    setMatchEvent,
    setShotMeterState,
  ]);

  useEffect(() => {
    if (gameState !== GAME_STATES.IN_PLAY || comboStreak <= 0) {
      return undefined;
    }

    if (comboExpiresAtRef.current === 0) {
      comboExpiresAtRef.current =
        nowMs() +
        (comboPauseRemainingRef.current > 0
          ? comboPauseRemainingRef.current
          : COMBO_CONFIG.WINDOW_MS);
      comboPauseRemainingRef.current = 0;
    }

    const timer = setInterval(() => {
      const remainingMs = Math.max(0, comboExpiresAtRef.current - nowMs());
      setComboTimeLeftMs(remainingMs);

      if (remainingMs <= 0) {
        clearComboState();
      }
    }, 100);

    return () => clearInterval(timer);
  }, [
    clearComboState,
    comboExpiresAtRef,
    comboPauseRemainingRef,
    comboStreak,
    gameState,
    nowMs,
    setComboTimeLeftMs,
  ]);

  useEffect(() => {
    if (comboStreak <= 0) {
      return;
    }

    if (gameState === GAME_STATES.PAUSED) {
      if (comboExpiresAtRef.current > 0) {
        comboPauseRemainingRef.current = Math.max(0, comboExpiresAtRef.current - nowMs());
        comboExpiresAtRef.current = 0;
        setComboTimeLeftMs(comboPauseRemainingRef.current);
      }
      return;
    }

  }, [comboExpiresAtRef, comboPauseRemainingRef, comboStreak, gameState, nowMs, setComboTimeLeftMs]);
}
