import { MOVEMENT_MAPPING_MODES } from "../input/movementMapping";
import { AI_CONFIG, CAMERA_CONFIG } from "./gameConfig";
import { INPUT_MODE_OVERRIDES } from "../runtime/runtimePolicy";

export const PUBLIC_CONTROL_TARGETS = Object.freeze({
  PLAYER: "player",
  BALL: "ball",
});

export const PUBLIC_CAMERA_POV_OPTIONS = Object.freeze([
  {
    value: CAMERA_CONFIG.MODES.BROADCAST_WIDE,
    label: "Broadcast Wide",
  },
  {
    value: CAMERA_CONFIG.MODES.PLAYER_CHASE,
    label: "Player Chase",
  },
  {
    value: CAMERA_CONFIG.MODES.BEHIND_PLAYER_WEST,
    label: "Behind Player (West of Ball)",
  },
  {
    value: CAMERA_CONFIG.MODES.ATTACKING_THIRD,
    label: "Attacking Third",
  },
  {
    value: CAMERA_CONFIG.MODES.GOAL_LINE,
    label: "Goal Line",
  },
  {
    value: CAMERA_CONFIG.MODES.FREE_ROAM,
    label: "Free Roam",
  },
]);

export const PUBLIC_MOVEMENT_MAPPING_OPTIONS = Object.freeze([
  {
    value: MOVEMENT_MAPPING_MODES.AUTO,
    label: "Auto (Per Camera)",
  },
  {
    value: MOVEMENT_MAPPING_MODES.CAMERA,
    label: "Camera Relative",
  },
  {
    value: MOVEMENT_MAPPING_MODES.WORLD,
    label: "World Relative",
  },
]);

export const PUBLIC_DIFFICULTY_OPTIONS = Object.freeze([
  {
    value: "easy",
    label: "Easy",
    detail: "More space, slower pressure",
  },
  {
    value: "normal",
    label: "Normal",
    detail: "Balanced match pace",
  },
  {
    value: "hard",
    label: "Hard",
    detail: "Faster pressure and earlier shots",
  },
]);

export const PUBLIC_INPUT_MODE_OPTIONS = Object.freeze([
  {
    value: INPUT_MODE_OVERRIDES.AUTO,
    label: "Auto",
  },
  {
    value: INPUT_MODE_OVERRIDES.DESKTOP,
    label: "Desktop",
  },
  {
    value: INPUT_MODE_OVERRIDES.MOBILE,
    label: "Mobile",
  },
]);

export const TEAM_FLAG_CLASS_BY_THEME = Object.freeze({
  brazil: "flag-brazil",
  argentina: "flag-argentina",
});

const DEFAULT_PUBLIC_GAME_CONFIG = Object.freeze({
  app: {
    title: "Goal Rush",
    shortName: "GoalRush",
    description:
      "Goal Rush is a browser-based arcade soccer prototype with retro-inspired presentation, physics, scoring, and match controls.",
  },
  teams: {
    teamOne: {
      name: "Brazil",
      shortName: "BRA",
      flagTheme: "brazil",
      flagClass: TEAM_FLAG_CLASS_BY_THEME.brazil,
    },
    teamTwo: {
      name: "Argentina",
      shortName: "ARG",
      flagTheme: "argentina",
      flagClass: TEAM_FLAG_CLASS_BY_THEME.argentina,
    },
  },
  defaults: {
    ballScale: 1,
    difficulty: AI_CONFIG.DEFAULT_DIFFICULTY,
    cameraMode: CAMERA_CONFIG.MODES.BROADCAST_WIDE,
    controlTarget: PUBLIC_CONTROL_TARGETS.PLAYER,
    inputModeOverride: INPUT_MODE_OVERRIDES.AUTO,
    soundEnabled: true,
    aiPaceMultiplier: 0.85,
    movementMappingMode: MOVEMENT_MAPPING_MODES.AUTO,
  },
  features: {
    enableE2ETestApi: false,
  },
});

const ALLOWED_DIFFICULTIES = new Set(PUBLIC_DIFFICULTY_OPTIONS.map((option) => option.value));
const ALLOWED_CAMERA_MODES = new Set(PUBLIC_CAMERA_POV_OPTIONS.map((option) => option.value));
const ALLOWED_CONTROL_TARGETS = new Set(Object.values(PUBLIC_CONTROL_TARGETS));
const ALLOWED_INPUT_MODE_OVERRIDES = new Set(PUBLIC_INPUT_MODE_OPTIONS.map((option) => option.value));
const ALLOWED_MOVEMENT_MAPPING_MODES = new Set(
  PUBLIC_MOVEMENT_MAPPING_OPTIONS.map((option) => option.value)
);
const ALLOWED_TEAM_FLAG_THEMES = new Set(Object.keys(TEAM_FLAG_CLASS_BY_THEME));

function parseString(value, fallback) {
  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function parseEnum(value, allowedValues, fallback) {
  const normalized = parseString(value, fallback);
  return allowedValues.has(normalized) ? normalized : fallback;
}

function parseBoolean(value, fallback) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === "true") {
    return true;
  }

  if (normalized === "false") {
    return false;
  }

  return fallback;
}

function decimalPlaces(value) {
  const text = String(value);
  const decimalIndex = text.indexOf(".");
  return decimalIndex === -1 ? 0 : text.length - decimalIndex - 1;
}

function clampNumber(value, { min, max, step, fallback }) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return fallback;
  }

  const clamped = Math.min(max, Math.max(min, numericValue));
  if (!Number.isFinite(step) || step <= 0) {
    return clamped;
  }

  const precision = decimalPlaces(step);
  const snapped = Math.round((clamped - min) / step) * step + min;
  return Number(snapped.toFixed(precision));
}

function resolveTeamConfig(env, envPrefix, fallbackTeam) {
  const flagTheme = parseEnum(
    env[`${envPrefix}_FLAG_THEME`],
    ALLOWED_TEAM_FLAG_THEMES,
    fallbackTeam.flagTheme
  );

  return {
    name: parseString(env[`${envPrefix}_NAME`], fallbackTeam.name),
    shortName: parseString(env[`${envPrefix}_SHORT_NAME`], fallbackTeam.shortName),
    flagTheme,
    flagClass: TEAM_FLAG_CLASS_BY_THEME[flagTheme],
  };
}

export function createPublicGameConfig(env = {}) {
  const defaults = DEFAULT_PUBLIC_GAME_CONFIG.defaults;

  return {
    app: {
      title: parseString(env.VITE_APP_TITLE, DEFAULT_PUBLIC_GAME_CONFIG.app.title),
      shortName: parseString(env.VITE_APP_SHORT_NAME, DEFAULT_PUBLIC_GAME_CONFIG.app.shortName),
      description: parseString(
        env.VITE_APP_DESCRIPTION,
        DEFAULT_PUBLIC_GAME_CONFIG.app.description
      ),
    },
    teams: {
      teamOne: resolveTeamConfig(env, "VITE_TEAM_ONE", DEFAULT_PUBLIC_GAME_CONFIG.teams.teamOne),
      teamTwo: resolveTeamConfig(env, "VITE_TEAM_TWO", DEFAULT_PUBLIC_GAME_CONFIG.teams.teamTwo),
    },
    defaults: {
      ballScale: clampNumber(env.VITE_DEFAULT_BALL_SCALE, {
        min: 0.5,
        max: 2,
        step: 0.1,
        fallback: defaults.ballScale,
      }),
      difficulty: parseEnum(
        env.VITE_DEFAULT_DIFFICULTY,
        ALLOWED_DIFFICULTIES,
        defaults.difficulty
      ),
      cameraMode: parseEnum(
        env.VITE_DEFAULT_CAMERA_MODE,
        ALLOWED_CAMERA_MODES,
        defaults.cameraMode
      ),
      controlTarget: parseEnum(
        env.VITE_DEFAULT_CONTROL_TARGET,
        ALLOWED_CONTROL_TARGETS,
        defaults.controlTarget
      ),
      inputModeOverride: parseEnum(
        env.VITE_DEFAULT_INPUT_MODE_OVERRIDE,
        ALLOWED_INPUT_MODE_OVERRIDES,
        defaults.inputModeOverride
      ),
      soundEnabled: parseBoolean(env.VITE_DEFAULT_SOUND_ENABLED, defaults.soundEnabled),
      aiPaceMultiplier: clampNumber(env.VITE_DEFAULT_AI_PACE_MULTIPLIER, {
        min: 0.6,
        max: 1.15,
        step: 0.05,
        fallback: defaults.aiPaceMultiplier,
      }),
      movementMappingMode: parseEnum(
        env.VITE_DEFAULT_MOVEMENT_MAPPING_MODE,
        ALLOWED_MOVEMENT_MAPPING_MODES,
        defaults.movementMappingMode
      ),
    },
    features: {
      enableE2ETestApi: parseBoolean(
        env.VITE_ENABLE_E2E_TEST_API,
        DEFAULT_PUBLIC_GAME_CONFIG.features.enableE2ETestApi
      ),
    },
  };
}
