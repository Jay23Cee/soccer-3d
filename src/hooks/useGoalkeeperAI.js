import { useEffect, useRef } from "react";
import { GAME_STATES } from "../config/gameConfig";
import { getTeamAttackDirection } from "../match/teamDirections";

export default function useGoalkeeperAI({
  enabled,
  ballSnapshot,
  difficulty,
  aiPaceMultiplier,
  currentHalf,
  gameState,
  goalkeeperConfig,
  pendingRestart,
  protectedPossessionTeamId,
  teamAttackDirections,
  updateGoalkeeperController,
  setGoalkeeperState,
  setBallActionCommand,
  goalkeeperLastUpdateAtRef,
  nowMs,
}) {
  const ballSnapshotRef = useRef(ballSnapshot);
  const currentHalfRef = useRef(currentHalf);
  const gameStateRef = useRef(gameState);
  const pendingRestartRef = useRef(pendingRestart);
  const protectedPossessionTeamIdRef = useRef(protectedPossessionTeamId);
  const teamAttackDirectionsRef = useRef(teamAttackDirections);

  useEffect(() => {
    ballSnapshotRef.current = ballSnapshot;
  }, [ballSnapshot]);

  useEffect(() => {
    currentHalfRef.current = currentHalf;
  }, [currentHalf]);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    pendingRestartRef.current = pendingRestart;
  }, [pendingRestart]);

  useEffect(() => {
    protectedPossessionTeamIdRef.current = protectedPossessionTeamId;
  }, [protectedPossessionTeamId]);

  useEffect(() => {
    teamAttackDirectionsRef.current = teamAttackDirections;
  }, [teamAttackDirections]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const timer = setInterval(() => {
      const latestBallSnapshot = ballSnapshotRef.current;

      if (!latestBallSnapshot) {
        return;
      }

      const now = nowMs();
      const deltaSeconds =
        goalkeeperLastUpdateAtRef.current > 0
          ? Math.max(0.01, (now - goalkeeperLastUpdateAtRef.current) / 1000)
          : goalkeeperConfig.UPDATE_INTERVAL_MS / 1000;
      goalkeeperLastUpdateAtRef.current = now;

      setGoalkeeperState((currentState) => {
        const nextTeamOne = updateGoalkeeperController({
          nowMs: now,
          deltaSeconds,
          difficulty,
          aiPaceMultiplier,
          keeperState: currentState.teamOne,
          ballSnapshot: latestBallSnapshot,
        });
        const nextTeamTwo = updateGoalkeeperController({
          nowMs: now,
          deltaSeconds,
          difficulty,
          aiPaceMultiplier,
          keeperState: currentState.teamTwo,
          ballSnapshot: latestBallSnapshot,
        });

        const distributingKeeper = nextTeamOne.saveRequested || nextTeamOne.distributionRequested
          ? nextTeamOne
          : nextTeamTwo.saveRequested || nextTeamTwo.distributionRequested
            ? nextTeamTwo
            : null;
        const latestGameState = gameStateRef.current;
        const latestPendingRestart = pendingRestartRef.current;
        const restartActive =
          latestPendingRestart &&
          latestPendingRestart.status !== "completed" &&
          latestPendingRestart.status !== "failed";
        const commandSuppressed =
          latestGameState !== GAME_STATES.IN_PLAY ||
          Boolean(restartActive) ||
          Boolean(protectedPossessionTeamIdRef.current);

        if (distributingKeeper?.distributeImpulse && !commandSuppressed) {
          const latestCurrentHalf = currentHalfRef.current;
          const targetDirection = getTeamAttackDirection(
            teamAttackDirectionsRef.current,
            distributingKeeper.teamId
          );
          setBallActionCommand((currentCommand) =>
            currentCommand || {
              id: `keeper-save-${distributingKeeper.teamId}-h${latestCurrentHalf}-${now}`,
              actorId: distributingKeeper.playerId,
              teamId: distributingKeeper.teamId,
              type: "clear",
              targetPlayerId: null,
              targetPosition: [
                0,
                0,
                targetDirection * 18,
              ],
              power: 1.15,
            }
          );
        }

        return {
          teamOne: nextTeamOne,
          teamTwo: nextTeamTwo,
        };
      });
    }, goalkeeperConfig.UPDATE_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [
    aiPaceMultiplier,
    difficulty,
    enabled,
    gameState,
    goalkeeperConfig.UPDATE_INTERVAL_MS,
    goalkeeperLastUpdateAtRef,
    nowMs,
    pendingRestart,
    protectedPossessionTeamId,
    setBallActionCommand,
    setGoalkeeperState,
    teamAttackDirections,
    updateGoalkeeperController,
  ]);
}
