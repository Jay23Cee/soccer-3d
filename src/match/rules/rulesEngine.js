import {
  FIELD_CONFIG,
  GAME_STATES,
  GOALKEEPER_PROFILES,
  MATCH_DURATION_SECONDS,
  PLAYER_PROFILES,
  TEAM_IDS,
  TEAM_ONE_PLAYER_IDS,
  TEAM_TWO_PLAYER_IDS,
} from "../../config/gameConfig";
import { classifyOutOfBoundsRestart as classifyRestartFromBounds } from "../restarts";
import { getTeamAttackDirection } from "../teamDirections";

const OFFSIDE_POSITION_EPSILON = 0.5;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getOpposingTeamId(teamId) {
  return teamId === TEAM_IDS.TEAM_ONE ? TEAM_IDS.TEAM_TWO : TEAM_IDS.TEAM_ONE;
}

function getOutfieldIdsForTeam(teamId) {
  return teamId === TEAM_IDS.TEAM_ONE ? TEAM_ONE_PLAYER_IDS : TEAM_TWO_PLAYER_IDS;
}

function getAllDefenderPositions(defendingTeamId, playerStates = {}, goalkeeperState = {}) {
  const outfieldPositions = getOutfieldIdsForTeam(defendingTeamId)
    .map((playerId) => playerStates[playerId]?.position)
    .filter(Array.isArray);
  const keeperPosition = goalkeeperState?.[defendingTeamId]?.position;

  return keeperPosition ? [...outfieldPositions, keeperPosition] : outfieldPositions;
}

function buildPassOriginPosition({
  actorId,
  playerStates = {},
  goalkeeperState = {},
  ballSnapshot = null,
}) {
  if (Array.isArray(playerStates[actorId]?.position)) {
    return [...playerStates[actorId].position];
  }

  const keeperProfile = Object.values(GOALKEEPER_PROFILES).find((profile) => profile.playerId === actorId);
  if (keeperProfile && Array.isArray(goalkeeperState?.[keeperProfile.teamId]?.position)) {
    return [...goalkeeperState[keeperProfile.teamId].position];
  }

  if (Array.isArray(ballSnapshot?.position)) {
    return [...ballSnapshot.position];
  }

  return null;
}

function buildReceiverPosition(targetPlayerId, playerStates = {}) {
  if (Array.isArray(playerStates[targetPlayerId]?.position)) {
    return [...playerStates[targetPlayerId].position];
  }

  return null;
}

function progressTowardGoal(position, attackDirection) {
  return (position?.[2] || 0) * attackDirection;
}

function isInOpponentHalf(position, attackDirection) {
  return progressTowardGoal(position, attackDirection) > OFFSIDE_POSITION_EPSILON;
}

function isAheadOfBall(receiverPosition, ballPosition, attackDirection) {
  return (
    progressTowardGoal(receiverPosition, attackDirection) >
    progressTowardGoal(ballPosition, attackDirection) + OFFSIDE_POSITION_EPSILON
  );
}

function getSecondLastDefenderProgress(defendingPositions = [], attackDirection) {
  if (defendingPositions.length < 2) {
    return null;
  }

  const sortedProgress = defendingPositions
    .map((position) => progressTowardGoal(position, attackDirection))
    .sort((left, right) => right - left);

  return sortedProgress[Math.min(1, sortedProgress.length - 1)];
}

function clampRestartSpot(position) {
  return [
    clamp(position[0], -FIELD_CONFIG.BOUNDARY.X_LIMIT + 2, FIELD_CONFIG.BOUNDARY.X_LIMIT - 2),
    0,
    clamp(position[2], -FIELD_CONFIG.BOUNDARY.Z_LIMIT + 6, FIELD_CONFIG.BOUNDARY.Z_LIMIT - 6),
  ];
}

export function classifyOutOfBoundsRestart(outOfBoundsSnapshot, teamAttackDirections) {
  return classifyRestartFromBounds(outOfBoundsSnapshot, teamAttackDirections);
}

export function shouldEnterHalftime({
  gameState,
  currentHalf,
  timeLeft,
  halftimeTriggered = false,
  matchDurationSeconds = MATCH_DURATION_SECONDS,
}) {
  if (halftimeTriggered || currentHalf !== 1) {
    return false;
  }

  if (
    [
      GAME_STATES.IDLE,
      GAME_STATES.INTRO,
      GAME_STATES.ENDED,
    ].includes(gameState)
  ) {
    return false;
  }

  const halftimeMark = Math.ceil(matchDurationSeconds / 2);
  return Number.isFinite(timeLeft) && timeLeft <= halftimeMark;
}

export function capturePassSnapshot({
  command,
  playerStates = {},
  goalkeeperState = {},
  ballSnapshot = null,
  teamAttackDirections,
  createdAtMs = 0,
}) {
  if (
    !command ||
    command.type !== "pass" ||
    !command.teamId ||
    !command.actorId ||
    !command.targetPlayerId
  ) {
    return null;
  }

  const receiverPosition = buildReceiverPosition(command.targetPlayerId, playerStates);
  const originPosition = buildPassOriginPosition({
    actorId: command.actorId,
    playerStates,
    goalkeeperState,
    ballSnapshot,
  });
  if (!originPosition || !receiverPosition) {
    return null;
  }

  const teamId = command.teamId;
  const opposingTeamId = getOpposingTeamId(teamId);
  const attackDirection = getTeamAttackDirection(teamAttackDirections, teamId);

  return {
    createdAtMs,
    teamId,
    opposingTeamId,
    actorId: command.actorId,
    targetPlayerId: command.targetPlayerId,
    attackDirection,
    ballPosition: originPosition,
    originPosition,
    receiverPosition,
  };
}

export function getOffsideDecision({
  passSnapshot,
  defendingPositions = null,
  playerStates = {},
  goalkeeperState = {},
}) {
  if (!passSnapshot?.teamId || !Array.isArray(passSnapshot.receiverPosition)) {
    return null;
  }

  const {
    actorId,
    attackDirection,
    ballPosition,
    opposingTeamId,
    receiverPosition,
    targetPlayerId,
    teamId,
  } = passSnapshot;
  const resolvedDefendingPositions =
    Array.isArray(defendingPositions) && defendingPositions.length > 0
      ? defendingPositions.filter(Array.isArray)
      : getAllDefenderPositions(opposingTeamId, playerStates, goalkeeperState);
  const secondLastDefenderProgress = getSecondLastDefenderProgress(
    resolvedDefendingPositions,
    attackDirection
  );

  if (secondLastDefenderProgress == null) {
    return null;
  }

  if (!isInOpponentHalf(receiverPosition, attackDirection)) {
    return null;
  }

  if (!isAheadOfBall(receiverPosition, ballPosition, attackDirection)) {
    return null;
  }

  const receiverProgress = progressTowardGoal(receiverPosition, attackDirection);
  if (receiverProgress <= secondLastDefenderProgress + OFFSIDE_POSITION_EPSILON) {
    return null;
  }

  return {
    actorId,
    attackingTeamId: teamId,
    defendingTeamId: opposingTeamId,
    targetPlayerId,
    spotPosition: clampRestartSpot(receiverPosition),
    receiverProgress,
    secondLastDefenderProgress,
  };
}

export function buildTargetedPassProfiles({
  playerStates = {},
  teamId,
}) {
  return getOutfieldIdsForTeam(teamId)
    .map((playerId) => ({
      playerId,
      position: playerStates[playerId]?.position || PLAYER_PROFILES[playerId]?.startPosition || null,
    }))
    .filter((entry) => Array.isArray(entry.position));
}
