import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  GOALKEEPER_PROFILES,
  OUTFIELD_ROSTER,
  PLAYER_IDS,
  PLAYER_PROFILES,
  TEAM_IDS,
  TEAM_ONE_PLAYER_IDS,
} from "../config/gameConfig";
import { MATCH_EVENT_TYPES } from "../match/events";
import {
  buildTeamGoalTargets,
  createInitialTeamAttackDirections,
  createOutfieldRosterForAttackDirections,
  getGoalAssignments,
  getTeamAttackDirection,
} from "../match/teamDirections";

const DEFAULT_OUTFIELD_PROFILE = PLAYER_PROFILES[PLAYER_IDS[0]];
const GOALKEEPER_PROFILES_BY_PLAYER_ID = Object.values(GOALKEEPER_PROFILES).reduce(
  (profiles, goalkeeperProfile) => {
    profiles[goalkeeperProfile.playerId] = {
      ...DEFAULT_OUTFIELD_PROFILE,
      ...goalkeeperProfile,
      startPosition: [...goalkeeperProfile.spawnPosition],
      startRotation: [...goalkeeperProfile.spawnRotation],
      spawnPosition: [...goalkeeperProfile.spawnPosition],
      spawnRotation: [...goalkeeperProfile.spawnRotation],
      kickPowerMultiplier: 1,
      sprintMultiplier: 1,
    };
    return profiles;
  },
  {}
);

function getPlayerProfile(playerId) {
  return (
    PLAYER_PROFILES[playerId] ||
    GOALKEEPER_PROFILES_BY_PLAYER_ID[playerId] ||
    DEFAULT_OUTFIELD_PROFILE
  );
}

function getNextTeamOnePlayerId(activePlayerId) {
  const currentIndex = TEAM_ONE_PLAYER_IDS.indexOf(activePlayerId);
  if (currentIndex === -1) {
    return TEAM_ONE_PLAYER_IDS[0];
  }

  return TEAM_ONE_PLAYER_IDS[(currentIndex + 1) % TEAM_ONE_PLAYER_IDS.length];
}

function selectBestDefender(playerStates, ballSnapshot, currentActivePlayerId, teamOneAttackDirection) {
  if (!ballSnapshot?.position) {
    return getNextTeamOnePlayerId(currentActivePlayerId);
  }

  const [ballX, , ballZ] = ballSnapshot.position;
  const defendDirection = -teamOneAttackDirection;
  const opponentDriveBiasZ = ballZ * defendDirection > 0 ? 1.15 : 1;

  const scoredPlayers = TEAM_ONE_PLAYER_IDS.filter((playerId) => playerId !== currentActivePlayerId)
    .map((playerId) => {
      const playerState = playerStates[playerId];
      if (!playerState) {
        return null;
      }

      const distanceToBall = Math.hypot(
        playerState.position[0] - ballX,
        playerState.position[2] - ballZ
      );
      const directionOfPlayBias =
        Math.max(0, playerState.position[2] * defendDirection) * opponentDriveBiasZ;
      const laneBias = Math.max(0, 20 - Math.abs(playerState.position[0] - ballX));
      const score = distanceToBall * 0.68 - directionOfPlayBias * 0.06 - laneBias * 0.04;

      return { playerId, score };
    })
    .filter(Boolean)
    .sort((left, right) => left.score - right.score);

  return scoredPlayers[0]?.playerId || getNextTeamOnePlayerId(currentActivePlayerId);
}

export default function useTeamState({
  ballSnapshot,
  emitTelemetryEvent,
  lastPlayerSwitchAtRef,
  nowMs,
  playerStates,
}) {
  const initialTeamDirections = useMemo(() => createInitialTeamAttackDirections(), []);
  const [teamAttackDirections, setTeamAttackDirections] = useState(() => ({
    ...initialTeamDirections,
  }));
  const [activePlayerId, setActivePlayerId] = useState(() => TEAM_ONE_PLAYER_IDS[0]);
  const [possessionState, setPossessionState] = useState(null);
  const teamAttackDirectionsRef = useRef({
    ...initialTeamDirections,
  });

  const outfieldRoster = useMemo(
    () => createOutfieldRosterForAttackDirections(OUTFIELD_ROSTER, teamAttackDirections),
    [teamAttackDirections]
  );
  const teamGoalTargets = useMemo(
    () => buildTeamGoalTargets(teamAttackDirections),
    [teamAttackDirections]
  );
  const goalAssignments = useMemo(
    () => getGoalAssignments(teamAttackDirections),
    [teamAttackDirections]
  );
  const teamOneAttackDirection = getTeamAttackDirection(
    teamAttackDirections,
    TEAM_IDS.TEAM_ONE
  );
  const activeProfile = useMemo(() => getPlayerProfile(activePlayerId), [activePlayerId]);
  const possessionOwnerLabel = useMemo(
    () => (possessionState ? getPlayerProfile(possessionState.playerId).label : "Loose Ball"),
    [possessionState]
  );
  const protectedPossessionTeamId =
    possessionState && GOALKEEPER_PROFILES_BY_PLAYER_ID[possessionState.playerId]
      ? possessionState.teamId
      : null;

  const applyTeamAttackDirections = useCallback((nextTeamAttackDirections) => {
    const normalizedDirections = {
      [TEAM_IDS.TEAM_ONE]: getTeamAttackDirection(nextTeamAttackDirections, TEAM_IDS.TEAM_ONE),
      [TEAM_IDS.TEAM_TWO]: getTeamAttackDirection(nextTeamAttackDirections, TEAM_IDS.TEAM_TWO),
    };
    teamAttackDirectionsRef.current = normalizedDirections;
    setTeamAttackDirections(normalizedDirections);
    return normalizedDirections;
  }, []);

  const handlePossessionChange = useCallback(
    (nextPossession) => {
      setPossessionState((current) => {
        const currentTeamId = current?.teamId || null;
        const currentPlayerId = current?.playerId || null;
        const nextTeamId = nextPossession?.teamId || null;
        const nextPlayerId = nextPossession?.playerId || null;
        if (currentTeamId === nextTeamId && currentPlayerId === nextPlayerId) {
          return current;
        }

        if (nextTeamId) {
          emitTelemetryEvent(MATCH_EVENT_TYPES.POSSESSION, { teamId: nextTeamId });
        }

        return nextPossession
          ? {
              teamId: nextTeamId,
              playerId: nextPlayerId,
            }
          : null;
      });
    },
    [emitTelemetryEvent]
  );

  const selectBestTeamOneDefender = useCallback(
    (currentActivePlayerId = activePlayerId) =>
      selectBestDefender(
        playerStates,
        ballSnapshot,
        currentActivePlayerId,
        teamOneAttackDirection
      ),
    [activePlayerId, ballSnapshot, playerStates, teamOneAttackDirection]
  );

  const syncControlledPlayer = useCallback(() => {
    if (!TEAM_ONE_PLAYER_IDS.includes(activePlayerId)) {
      const fallbackPlayerId =
        possessionState?.teamId === TEAM_IDS.TEAM_TWO
          ? selectBestTeamOneDefender(TEAM_ONE_PLAYER_IDS[0])
          : TEAM_ONE_PLAYER_IDS[0];
      if (fallbackPlayerId !== activePlayerId) {
        setActivePlayerId(fallbackPlayerId);
        lastPlayerSwitchAtRef.current = nowMs();
      }
      return;
    }

    if (
      possessionState?.teamId === TEAM_IDS.TEAM_ONE &&
      TEAM_ONE_PLAYER_IDS.includes(possessionState.playerId) &&
      possessionState.playerId &&
      possessionState.playerId !== activePlayerId
    ) {
      setActivePlayerId(possessionState.playerId);
      lastPlayerSwitchAtRef.current = nowMs();
    }
  }, [
    activePlayerId,
    lastPlayerSwitchAtRef,
    nowMs,
    possessionState,
    selectBestTeamOneDefender,
  ]);

  useEffect(() => {
    syncControlledPlayer();
  }, [syncControlledPlayer]);

  const resetTeamStateForMatchStart = useCallback(
    (nextTeamAttackDirections = initialTeamDirections) => {
      applyTeamAttackDirections(nextTeamAttackDirections);
      setActivePlayerId(TEAM_ONE_PLAYER_IDS[0]);
      setPossessionState(null);
      lastPlayerSwitchAtRef.current = 0;
    },
    [applyTeamAttackDirections, initialTeamDirections, lastPlayerSwitchAtRef]
  );

  const resetTeamStateForScenario = useCallback(
    ({
      nextTeamAttackDirections = initialTeamDirections,
      nextActivePlayerId = TEAM_ONE_PLAYER_IDS[0],
      nextPossessionState = null,
    } = {}) => {
      applyTeamAttackDirections(nextTeamAttackDirections);
      setActivePlayerId(nextActivePlayerId);
      setPossessionState(nextPossessionState);
      lastPlayerSwitchAtRef.current = 0;
    },
    [applyTeamAttackDirections, initialTeamDirections, lastPlayerSwitchAtRef]
  );

  return {
    activePlayerId,
    activeProfile,
    applyTeamAttackDirections,
    getNextTeamOnePlayerId,
    goalAssignments,
    handlePossessionChange,
    outfieldRoster,
    possessionOwnerLabel,
    possessionState,
    protectedPossessionTeamId,
    resetTeamStateForMatchStart,
    resetTeamStateForScenario,
    selectBestTeamOneDefender,
    setActivePlayerId,
    syncControlledPlayer,
    teamAttackDirections,
    teamAttackDirectionsRef,
    teamGoalTargets,
    teamOneAttackDirection,
  };
}
