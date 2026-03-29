import { useCallback } from "react";
import { buildRestartPassCommand } from "../input/playerCommands";
import {
  createKickoffRestartSetup,
  createRestartSetup,
  RESTART_TYPES,
} from "../match/restarts";

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function createPendingRestartState(restartSetup, delayMs, status, commandId, id, nowMs, extraState = {}) {
  if (!restartSetup) {
    return null;
  }

  return {
    id: id || `${restartSetup.type}-${restartSetup.takerId}-${Math.round(nowMs())}`,
    type: restartSetup.type,
    teamId: restartSetup.teamId,
    takerId: restartSetup.takerId,
    receiverId: restartSetup.receiverId,
    spotPosition: [...restartSetup.spotPosition],
    receiverPosition: Array.isArray(restartSetup.receiverPosition)
      ? [...restartSetup.receiverPosition]
      : null,
    delayMs,
    commandId,
    status,
    ...extraState,
  };
}

export default function useRestartFlow({
  PLAYER_IDS,
  TEAM_IDS,
  TEAM_ONE_PLAYER_IDS,
  clearCpuAutomationState,
  clearKickoffSequence,
  clearPlayerInput,
  createInitialGoalkeeperStates,
  createInitialOutfieldAiStates,
  createOutfieldRosterForAttackDirections,
  emitTelemetryEvent,
  fieldConfig,
  gameStates,
  getPlayerProfile,
  goalkeeperConfig,
  goalkeeperLastUpdateAtRef,
  goalkeeperState,
  kickoffCommandTimeoutRef,
  kickoffRef,
  keeperPuntSequenceRef,
  lastKickoffRef,
  nowMs,
  outfieldRoster,
  pendingKickoffRef,
  pendingControlTransferRef,
  playerStates,
  queueBallActionCommandRef,
  resetPlayers,
  safeResetBall,
  setBallActionCommand,
  setGameState,
  setGoalkeeperState,
  setIsSprintHeld,
  setOutfieldAiStates,
  setPendingRestart,
  setPlayerStates,
  setPossessionState,
  setTackleCommand,
  teamAttackDirectionsRef,
  aiLastUpdateAtRef,
}) {
  const resetFieldForRestart = useCallback(
    (restartSetup) => {
      const activeDirections = restartSetup?.teamAttackDirections || teamAttackDirectionsRef.current;
      clearCpuAutomationState();
      resetPlayers(activeDirections);
      setPlayerStates(restartSetup.playerStates);
      setOutfieldAiStates(
        createInitialOutfieldAiStates(
          createOutfieldRosterForAttackDirections(outfieldRoster, activeDirections)
        )
      );
      setGoalkeeperState(createInitialGoalkeeperStates(activeDirections));
      setBallActionCommand(null);
      setTackleCommand(null);
      setPossessionState(null);
      aiLastUpdateAtRef.current = 0;
      goalkeeperLastUpdateAtRef.current = 0;
      return restartSetup;
    },
    [
      aiLastUpdateAtRef,
      clearCpuAutomationState,
      createInitialGoalkeeperStates,
      createInitialOutfieldAiStates,
      createOutfieldRosterForAttackDirections,
      goalkeeperLastUpdateAtRef,
      outfieldRoster,
      resetPlayers,
      setBallActionCommand,
      setGoalkeeperState,
      setOutfieldAiStates,
      setPlayerStates,
      setPossessionState,
      setTackleCommand,
      teamAttackDirectionsRef,
    ]
  );

  const startRestart = useCallback(
    (nextRestartSetup, delayMs = 0) => {
      clearKickoffSequence();
      const restartSetup = resetFieldForRestart(nextRestartSetup);
      const restartSequenceId = `restart-seq-${restartSetup.type}-${restartSetup.takerId}-${Math.round(
        nowMs()
      )}`;

      setPendingRestart(
        createPendingRestartState(
          restartSetup,
          delayMs,
          delayMs > 0 ? "staged" : "arming",
          null,
          restartSequenceId,
          nowMs
        )
      );

      if (restartSetup.type === RESTART_TYPES.KICKOFF) {
        lastKickoffRef.current = {
          id: restartSequenceId,
          commandId: null,
          teamId: restartSetup.teamId,
          takerId: restartSetup.takerId,
          receiverId: restartSetup.receiverId,
          status: delayMs > 0 ? "staged" : "arming",
        };
      } else {
        lastKickoffRef.current = null;
      }

      setGameState((current) => {
        if (current === gameStates.ENDED) {
          return gameStates.ENDED;
        }

        return restartSetup.type === RESTART_TYPES.KICKOFF
          ? gameStates.KICKOFF
          : gameStates.RESTART;
      });

      const launchRestart = () => {
        const kickoffHandle = kickoffRef.current;
        if (!kickoffHandle) {
          setPendingRestart((current) =>
            current?.id === restartSequenceId ? { ...current, status: "failed" } : current
          );
          lastKickoffRef.current = lastKickoffRef.current
            ? { ...lastKickoffRef.current, status: "failed" }
            : null;
          safeResetBall();
          setGameState((current) =>
            current === gameStates.ENDED ? gameStates.ENDED : gameStates.IN_PLAY
          );
          return;
        }

        const command = buildRestartPassCommand({
          type: restartSetup.type,
          actorId: restartSetup.takerId,
          receiverId: restartSetup.receiverId,
          receiverPosition: restartSetup.receiverPosition,
          nowMs: nowMs(),
          teamId: restartSetup.teamId,
        });
        const queued = queueBallActionCommandRef?.current
          ? queueBallActionCommandRef.current(command)
          : (setBallActionCommand(command), true);
        if (!queued) {
          return;
        }
        pendingKickoffRef.current = {
          commandId: command.id,
          restartId: restartSequenceId,
          type: restartSetup.type,
          teamId: restartSetup.teamId,
        };
        kickoffCommandTimeoutRef.current = null;
        pendingControlTransferRef.current = null;
        setPendingRestart((current) =>
          current?.id === restartSequenceId
            ? { ...current, commandId: command.id, status: "launched" }
            : current
        );

        if (restartSetup.type === RESTART_TYPES.KICKOFF) {
          lastKickoffRef.current = lastKickoffRef.current
            ? { ...lastKickoffRef.current, commandId: command.id, status: "launched" }
            : null;
        }

        emitTelemetryEvent(restartSetup.type, { teamId: restartSetup.teamId });
        kickoffHandle({
          id: `setup-${command.id}`,
          type: restartSetup.type,
          teamId: restartSetup.teamId,
          takerId: restartSetup.takerId,
          spotPosition: restartSetup.spotPosition,
        });
      };

      if (delayMs > 0) {
        kickoffCommandTimeoutRef.current = setTimeout(() => {
          kickoffCommandTimeoutRef.current = null;
          launchRestart();
        }, delayMs);
        return;
      }

      launchRestart();
    },
    [
      clearKickoffSequence,
      emitTelemetryEvent,
      gameStates.ENDED,
      gameStates.IN_PLAY,
      gameStates.KICKOFF,
      gameStates.RESTART,
      kickoffCommandTimeoutRef,
      kickoffRef,
      lastKickoffRef,
      nowMs,
      pendingControlTransferRef,
      pendingKickoffRef,
      queueBallActionCommandRef,
      resetFieldForRestart,
      safeResetBall,
      setBallActionCommand,
      setGameState,
      setPendingRestart,
    ]
  );

  const startKickoffRestart = useCallback(
    (kickingTeamId, delayMs = 0, nextTeamAttackDirections = teamAttackDirectionsRef.current) => {
      startRestart(createKickoffRestartSetup(kickingTeamId, nextTeamAttackDirections), delayMs);
    },
    [startRestart, teamAttackDirectionsRef]
  );

  const startKeeperPuntRestart = useCallback(
    (keeperTeamId, keeperPlayerId) => {
      const activeDirections = teamAttackDirectionsRef.current;
      const keeper = goalkeeperState[keeperTeamId];
      if (!keeper || !keeperPlayerId) {
        return;
      }

      clearKickoffSequence();
      clearCpuAutomationState();
      clearPlayerInput();
      setIsSprintHeld(false);
      pendingControlTransferRef.current = null;
      setBallActionCommand(null);
      setTackleCommand(null);
      aiLastUpdateAtRef.current = 0;
      goalkeeperLastUpdateAtRef.current = 0;

      const now = nowMs();
      const attackDirection = activeDirections[keeperTeamId];
      const resolvedTeamPlayerIds =
        keeperTeamId === TEAM_IDS.TEAM_ONE
          ? TEAM_ONE_PLAYER_IDS
          : PLAYER_IDS.filter((playerId) => !TEAM_ONE_PLAYER_IDS.includes(playerId));
      const holdingRestartId = `restart-seq-${RESTART_TYPES.KEEPER_PUNT}-${keeperPlayerId}-${Math.round(
        now
      )}`;
      const spotPosition = [
        clamp(keeper.position[0], -10, 10),
        0,
        clamp(
          keeper.position[2],
          -fieldConfig.BOUNDARY.Z_LIMIT + 8,
          fieldConfig.BOUNDARY.Z_LIMIT - 8
        ),
      ];
      const initialTargets = {};
      PLAYER_IDS.forEach((playerId) => {
        initialTargets[playerId] = playerStates[playerId];
      });
      const preferredReceiver = resolvedTeamPlayerIds
        .map((playerId) => {
          const playerState = playerStates[playerId] || initialTargets[playerId];
          if (!playerState) {
            return null;
          }

          return {
            playerId,
            position: [...playerState.position],
            progress: playerState.position[2] * attackDirection,
            widthPenalty: Math.abs(playerState.position[0]),
          };
        })
        .filter(Boolean)
        .sort((left, right) => {
          if (right.progress !== left.progress) {
            return right.progress - left.progress;
          }

          return left.widthPenalty - right.widthPenalty;
        })[0] || null;
      const fallbackReceiverPosition = [
        0,
        0,
        clamp(
          spotPosition[2] + attackDirection * 34,
          -fieldConfig.BOUNDARY.Z_LIMIT + 4,
          fieldConfig.BOUNDARY.Z_LIMIT - 4
        ),
      ];
      const restartSetup = createRestartSetup({
        type: RESTART_TYPES.KEEPER_PUNT,
        teamId: keeperTeamId,
        spotPosition,
        teamAttackDirections: activeDirections,
        takerId: keeperPlayerId,
        receiverId: preferredReceiver?.playerId || null,
        receiverPosition: preferredReceiver?.position || fallbackReceiverPosition,
      });
      const targetGoalkeeperStates = createInitialGoalkeeperStates(activeDirections);
      targetGoalkeeperStates[keeperTeamId] = {
        ...targetGoalkeeperStates[keeperTeamId],
        ...keeper,
        mode: "distribute",
        position: [...restartSetup.spotPosition],
        rotation: [...(keeper.rotation || targetGoalkeeperStates[keeperTeamId].rotation)],
      };

      keeperPuntSequenceRef.current = {
        id: holdingRestartId,
        possessionKey: `${keeperTeamId}-${keeperPlayerId}-${Math.round(now)}`,
        startedAtMs: now,
        holdUntilMs: now + goalkeeperConfig.RESTART_HOLD_MS,
        teamId: keeperTeamId,
        keeperPlayerId,
        originPlayerStates: PLAYER_IDS.reduce((result, playerId) => {
          const state = playerStates[playerId] || restartSetup.playerStates[playerId];
          result[playerId] = {
            position: [...(state?.position || getPlayerProfile(playerId).startPosition)],
            rotation: [...(state?.rotation || getPlayerProfile(playerId).startRotation)],
          };
          return result;
        }, {}),
        targetPlayerStates: restartSetup.playerStates,
        targetGoalkeeperStates,
        restartSetup,
      };

      setGoalkeeperState(targetGoalkeeperStates);
      setOutfieldAiStates(
        createInitialOutfieldAiStates(
          createOutfieldRosterForAttackDirections(outfieldRoster, activeDirections)
        )
      );
      setPendingRestart(
        createPendingRestartState(
          restartSetup,
          goalkeeperConfig.RESTART_HOLD_MS,
          "staged",
          null,
          holdingRestartId,
          nowMs,
          {
            createdAtMs: now,
            holdUntilMs: now + goalkeeperConfig.RESTART_HOLD_MS,
            progress: 0,
          }
        )
      );
      setGameState((current) =>
        current === gameStates.ENDED ? gameStates.ENDED : gameStates.RESTART
      );
    },
    [
      PLAYER_IDS,
      TEAM_IDS.TEAM_ONE,
      TEAM_ONE_PLAYER_IDS,
      aiLastUpdateAtRef,
      clearCpuAutomationState,
      clearKickoffSequence,
      clearPlayerInput,
      createInitialGoalkeeperStates,
      createInitialOutfieldAiStates,
      createOutfieldRosterForAttackDirections,
      emitTelemetryEvent,
      fieldConfig.BOUNDARY.Z_LIMIT,
      gameStates.ENDED,
      gameStates.RESTART,
      getPlayerProfile,
      goalkeeperConfig.RESTART_HOLD_MS,
      goalkeeperLastUpdateAtRef,
      goalkeeperState,
      keeperPuntSequenceRef,
      nowMs,
      outfieldRoster,
      pendingControlTransferRef,
      playerStates,
      setBallActionCommand,
      setGameState,
      setGoalkeeperState,
      setIsSprintHeld,
      setOutfieldAiStates,
      setPendingRestart,
      setTackleCommand,
      teamAttackDirectionsRef,
    ]
  );

  return {
    resetFieldForRestart,
    startKickoffRestart,
    startKeeperPuntRestart,
    startRestart,
  };
}
