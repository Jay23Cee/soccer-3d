import { useCallback, useEffect } from "react";
import { GAME_STATES } from "../config/gameConfig";
import { MATCH_EVENT_TYPES } from "../match/events";
import { createRestartSetup, RESTART_TYPES } from "../match/restarts";
import {
  capturePassSnapshot,
  classifyOutOfBoundsRestart,
  getOffsideDecision,
} from "../match/rules/rulesEngine";

export default function useGameRules({
  ballActionCommandRef,
  ballSnapshot,
  clearCpuAutomationState,
  emitTelemetryEvent,
  gameState,
  goalkeeperState,
  nowMs,
  pendingControlTransferRef,
  pendingKickoffRef,
  playerStates,
  queueBallActionCommandRef,
  replayActive,
  safeResetBall,
  setBallActionCommand,
  setMatchEvent,
  startRestart,
  teamAttackDirections,
  teamAttackDirectionsRef,
}) {
  const handleOutOfBounds = useCallback(
    (outOfBoundsSnapshot) => {
      if (gameState !== GAME_STATES.IN_PLAY || replayActive) {
        return;
      }

      const restartDecision = classifyOutOfBoundsRestart(
        outOfBoundsSnapshot,
        teamAttackDirectionsRef.current
      );
      if (!restartDecision) {
        safeResetBall();
        return;
      }

      startRestart(
        createRestartSetup({
          ...restartDecision,
          teamAttackDirections: teamAttackDirectionsRef.current,
        }),
        restartDecision.delayMs
      );
    },
    [gameState, replayActive, safeResetBall, startRestart, teamAttackDirectionsRef]
  );

  const handleOffsideDecision = useCallback(
    (offsideDecision) => {
      if (!offsideDecision) {
        return false;
      }

      pendingControlTransferRef.current = null;
      pendingKickoffRef.current = null;
      setBallActionCommand(null);
      const telemetryEvent = emitTelemetryEvent(MATCH_EVENT_TYPES.OFFSIDE, {
        teamId: offsideDecision.defendingTeamId,
      });
      setMatchEvent({
        type: MATCH_EVENT_TYPES.OFFSIDE,
        teamName: telemetryEvent.teamName,
        id: telemetryEvent.id,
      });
      clearCpuAutomationState();
      startRestart(
        createRestartSetup({
          type: RESTART_TYPES.OFFSIDE_FREE_KICK,
          teamId: offsideDecision.defendingTeamId,
          spotPosition: offsideDecision.spotPosition,
          teamAttackDirections: teamAttackDirectionsRef.current,
        }),
        320
      );
      return true;
    },
    [
      clearCpuAutomationState,
      emitTelemetryEvent,
      pendingControlTransferRef,
      pendingKickoffRef,
      setBallActionCommand,
      setMatchEvent,
      startRestart,
      teamAttackDirectionsRef,
    ]
  );

  const queueBallActionCommand = useCallback(
    (nextCommand) => {
      if (!nextCommand || ballActionCommandRef.current) {
        return false;
      }

      const passSnapshot = capturePassSnapshot({
        command: nextCommand,
        playerStates,
        goalkeeperState,
        ballSnapshot,
        teamAttackDirections,
        createdAtMs: nowMs(),
      });
      const offsideDecision = passSnapshot
        ? getOffsideDecision({
            passSnapshot,
            playerStates,
            goalkeeperState,
          })
        : null;
      if (offsideDecision) {
        handleOffsideDecision(offsideDecision);
        return false;
      }

      setBallActionCommand(nextCommand);
      return true;
    },
    [
      ballActionCommandRef,
      ballSnapshot,
      goalkeeperState,
      handleOffsideDecision,
      nowMs,
      playerStates,
      setBallActionCommand,
      teamAttackDirections,
    ]
  );

  useEffect(() => {
    queueBallActionCommandRef.current = queueBallActionCommand;
  }, [queueBallActionCommand, queueBallActionCommandRef]);

  return {
    handleOutOfBounds,
    queueBallActionCommand,
  };
}
