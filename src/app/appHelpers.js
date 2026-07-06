import {
  BALL_ZONES,
  createInitialOutfieldAiState,
} from "../ai/outfieldController";
import {
  createInitialGoalkeeperState,
} from "../ai/goalkeeperController";
import {
  CAMERA_CONFIG,
  GAME_STATES,
  GOALKEEPER_PROFILES,
  OUTFIELD_ROSTER,
  PLAYER_IDS,
  PLAYER_PROFILES,
  PLAYER_STAMINA_CONFIG,
  TEAM_IDS,
  TEAM_TWO_PLAYER_IDS,
} from "../config/gameConfig";
import {
  PUBLIC_CAMERA_POV_OPTIONS,
  PUBLIC_DIFFICULTY_OPTIONS,
  PUBLIC_MOVEMENT_MAPPING_OPTIONS,
} from "../config/publicGameConfig";
import {
  createInitialTeamAttackDirections,
  createPlayerStatesForAttackDirections,
} from "../match/teamDirections";

const DEFAULT_OUTFIELD_PROFILE = PLAYER_PROFILES[PLAYER_IDS[0]];

export const GOALKEEPER_PROFILES_BY_PLAYER_ID = Object.values(GOALKEEPER_PROFILES).reduce(
  (profilesByPlayerId, profile) => {
    profilesByPlayerId[profile.playerId] = {
      ...DEFAULT_OUTFIELD_PROFILE,
      ...profile,
      startPosition: [...profile.spawnPosition],
      startRotation: [...profile.spawnRotation],
      spawnPosition: [...profile.spawnPosition],
      spawnRotation: [...profile.spawnRotation],
      kickPowerMultiplier: 1,
      sprintMultiplier: 1,
    };
    return profilesByPlayerId;
  },
  {}
);

export const INITIAL_TEAM_ATTACK_DIRECTIONS = createInitialTeamAttackDirections();
export const CAMERA_POV_OPTIONS = PUBLIC_CAMERA_POV_OPTIONS;
export const MOVEMENT_MAPPING_OPTIONS = PUBLIC_MOVEMENT_MAPPING_OPTIONS;
export const DIFFICULTY_OPTIONS = PUBLIC_DIFFICULTY_OPTIONS;
export const ACTIVE_PLAYER_STRENGTHS = {
  player_one: "Kick + Speed",
  player_two: "Support Runner",
};

const SHOT_METER_IDLE = {
  isCharging: false,
  chargeRatio: 0,
  isPerfect: false,
  canShoot: false,
};

export function createShotMeterState(nextState = {}) {
  return {
    ...SHOT_METER_IDLE,
    ...nextState,
  };
}

export function createInitialCameraState() {
  return {
    mode: CAMERA_CONFIG.MODES.LANDING_HERO,
    position: [...CAMERA_CONFIG.LANDING_HERO.BASE_POSITION],
    target: [...CAMERA_CONFIG.LANDING_HERO.TARGET],
    fov: CAMERA_CONFIG.FOV.LANDING_HERO,
  };
}

export function createInitialReplayState(replayConfig) {
  return {
    mode: replayConfig.STATE.IDLE,
    isPlaying: false,
    canSkip: false,
    eventType: null,
    eventId: null,
    currentPlaybackIndex: 0,
    totalPlaybackFrames: 0,
    source: null,
    playlistIndex: 0,
    playlistLength: 0,
  };
}

export function createEmptyHighlightPlaylistState() {
  return {
    active: false,
    clipIds: [],
    currentIndex: -1,
    playbackStarted: false,
  };
}

export function getPlayerProfile(playerId) {
  return (
    PLAYER_PROFILES[playerId] ||
    GOALKEEPER_PROFILES_BY_PLAYER_ID[playerId] ||
    PLAYER_PROFILES[PLAYER_IDS[0]]
  );
}

export function createInitialPlayerStates(
  teamAttackDirections = createInitialTeamAttackDirections()
) {
  return createPlayerStatesForAttackDirections(teamAttackDirections);
}

export function createInitialOutfieldAiStates(outfieldRoster = OUTFIELD_ROSTER) {
  return outfieldRoster.reduce((accumulator, player) => {
    accumulator[player.playerId] = createInitialOutfieldAiState(player.spawnPosition);
    return accumulator;
  }, {});
}

export function createInitialGoalkeeperStates(
  teamAttackDirections = createInitialTeamAttackDirections()
) {
  return {
    teamOne: createInitialGoalkeeperState(TEAM_IDS.TEAM_ONE, { teamAttackDirections }),
    teamTwo: createInitialGoalkeeperState(TEAM_IDS.TEAM_TWO, { teamAttackDirections }),
  };
}

export function createInitialTeamAttackMemory() {
  return {
    [TEAM_IDS.TEAM_ONE]: {
      possessionStartMs: null,
      ballZone: BALL_ZONES.MIDFIELD,
      actionLocks: {},
    },
    [TEAM_IDS.TEAM_TWO]: {
      possessionStartMs: null,
      ballZone: BALL_ZONES.MIDFIELD,
      actionLocks: {},
    },
  };
}

export function isCpuBallActionCommand(command) {
  if (!command) {
    return false;
  }

  return TEAM_TWO_PLAYER_IDS.includes(command.actorId) || command.id?.startsWith("cpu-") === true;
}

export function createScenarioPlayerStates(overrides = {}) {
  const nextStates = createInitialPlayerStates();

  Object.entries(overrides).forEach(([playerId, override]) => {
    if (!nextStates[playerId]) {
      return;
    }

    nextStates[playerId] = {
      ...nextStates[playerId],
      ...override,
      position: override.position ? [...override.position] : nextStates[playerId].position,
      rotation: override.rotation ? [...override.rotation] : nextStates[playerId].rotation,
    };
  });

  return nextStates;
}

export function createScenarioGoalkeeperState(overrides = {}) {
  const nextState = createInitialGoalkeeperStates();

  Object.entries(overrides).forEach(([teamId, override]) => {
    if (!nextState[teamId]) {
      return;
    }

    nextState[teamId] = {
      ...nextState[teamId],
      ...override,
      position: override.position ? [...override.position] : nextState[teamId].position,
      rotation: override.rotation ? [...override.rotation] : nextState[teamId].rotation,
    };
  });

  return nextState;
}

export function getOpposingTeamId(teamId) {
  return teamId === TEAM_IDS.TEAM_ONE ? TEAM_IDS.TEAM_TWO : TEAM_IDS.TEAM_ONE;
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function clampStamina(playerId, value) {
  const maxStamina = getPlayerProfile(playerId).staminaMax;
  return clamp(value, 0, maxStamina);
}

export function getStaminaRatio(playerId, stamina) {
  const maxStamina = getPlayerProfile(playerId).staminaMax;

  if (maxStamina <= 0) {
    return 0;
  }

  return clamp(stamina / maxStamina, 0, 1);
}

function isLowStamina(staminaRatio) {
  return staminaRatio <= PLAYER_STAMINA_CONFIG.LOW_THRESHOLD_RATIO;
}

export function computeMovementSpeed(profile, staminaRatio, sprinting, sprintLocked) {
  const sprintMultiplier = sprinting && !sprintLocked ? profile.sprintMultiplier : 1;
  const lowStaminaMultiplier = isLowStamina(staminaRatio)
    ? PLAYER_STAMINA_CONFIG.LOW_SPEED_MULTIPLIER
    : 1;

  return profile.baseRunSpeed * sprintMultiplier * lowStaminaMultiplier;
}

export function computeKickMultiplier(profile, staminaRatio) {
  const lowStaminaMultiplier = isLowStamina(staminaRatio)
    ? PLAYER_STAMINA_CONFIG.LOW_KICK_MULTIPLIER
    : 1;

  return profile.kickPowerMultiplier * lowStaminaMultiplier;
}

export function formatClock(totalSeconds) {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function nowMs() {
  if (typeof performance !== "undefined") {
    return performance.now();
  }

  return Date.now();
}

export function lerp(start, end, alpha) {
  return start + (end - start) * alpha;
}

export function interpolateVector(from, to, alpha) {
  return [
    lerp(from[0], to[0], alpha),
    lerp(from[1], to[1], alpha),
    lerp(from[2], to[2], alpha),
  ];
}

export function resolveScoringTeamId(goalDescriptor, goalAssignments) {
  if (goalDescriptor === TEAM_IDS.TEAM_ONE || goalDescriptor === "teamOne") {
    return TEAM_IDS.TEAM_ONE;
  }

  if (goalDescriptor === TEAM_IDS.TEAM_TWO || goalDescriptor === "teamTwo") {
    return TEAM_IDS.TEAM_TWO;
  }

  return goalDescriptor === "negativeZ" ? goalAssignments.negativeZ : goalAssignments.positiveZ;
}

export function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function createClockLabel(timeLeftSeconds) {
  return formatClock(timeLeftSeconds);
}

export function bindMediaQueryListener(mediaQuery, listener) {
  if (!mediaQuery) {
    return () => {};
  }

  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }

  if (typeof mediaQuery.addListener === "function") {
    mediaQuery.addListener(listener);
    return () => mediaQuery.removeListener(listener);
  }

  return () => {};
}

export function detectQualityMode() {
  if (typeof window === "undefined") {
    return "desktop";
  }

  const isSmallViewport = window.innerWidth <= 900;
  const isCoarsePointer =
    typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

  return isSmallViewport || isCoarsePointer ? "mobile" : "desktop";
}

export function isEditableElement(element) {
  if (!element || typeof element !== "object") {
    return false;
  }

  if (element.isContentEditable) {
    return true;
  }

  const tagName = typeof element.tagName === "string" ? element.tagName.toLowerCase() : "";
  return tagName === "input" || tagName === "select" || tagName === "textarea";
}

export function statusText(gameState) {
  switch (gameState) {
    case GAME_STATES.IDLE:
      return "Idle";
    case GAME_STATES.INTRO:
      return "Pre-match Intro";
    case GAME_STATES.IN_PLAY:
      return "In Play";
    case GAME_STATES.GOAL_SCORED:
      return "Goal Scored";
    case GAME_STATES.KICKOFF:
      return "Kickoff";
    case GAME_STATES.RESTART:
      return "Restart";
    case GAME_STATES.HALFTIME:
      return "Halftime";
    case GAME_STATES.PAUSED:
      return "Paused";
    case GAME_STATES.ENDED:
      return "Match Ended";
    default:
      return "Unknown";
  }
}

export function clockLabel(gameState) {
  switch (gameState) {
    case GAME_STATES.KICKOFF:
      return "Kickoff";
    case GAME_STATES.RESTART:
      return "Restart";
    case GAME_STATES.HALFTIME:
      return "Halftime";
    case GAME_STATES.PAUSED:
      return "Paused";
    case GAME_STATES.ENDED:
      return "Full Time";
    case GAME_STATES.INTRO:
      return "Warmup";
    default:
      return "Live";
  }
}
