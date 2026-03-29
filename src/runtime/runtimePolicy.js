export const INPUT_MODE_OVERRIDES = Object.freeze({
  AUTO: "auto",
  DESKTOP: "desktop",
  MOBILE: "mobile",
});

export const RUNTIME_INTERACTION_MODES = Object.freeze({
  DESKTOP: "desktop",
  MOBILE: "mobile",
});

export const RUNTIME_FORM_FACTORS = Object.freeze({
  PHONE: "phone",
  TABLET: "tablet",
  DESKTOP: "desktop",
});

export const RUNTIME_INPUT_SOURCES = Object.freeze({
  KEYBOARD: "keyboard",
  TOUCH: "touch",
  GAMEPAD: "gamepad",
});

export const RUNTIME_HUD_MODES = Object.freeze({
  DESKTOP: "desktop",
  COMPACT_MOBILE: "compactMobile",
});

export const RUNTIME_CONTROL_POLICIES = Object.freeze({
  PLAYER_ONLY: "playerOnly",
  DESKTOP_FULL: "desktopFull",
});

export const RUNTIME_CAMERA_POLICIES = Object.freeze({
  FULL: "full",
  MOBILE_RESTRICTED: "mobileRestricted",
});

export const RUNTIME_SAFE_AREA_MODES = Object.freeze({
  ENABLED: "enabled",
  DEBUG_OFF: "debugOff",
});

const PHONE_MAX_WIDTH = 767;
const TABLET_MAX_WIDTH = 1180;

function safeMatchMedia(windowObject, query) {
  if (!windowObject || typeof windowObject.matchMedia !== "function") {
    return false;
  }

  return windowObject.matchMedia(query).matches;
}

export function hasTouchCapability(
  windowObject = typeof window !== "undefined" ? window : undefined,
  navigatorObject = typeof navigator !== "undefined" ? navigator : undefined
) {
  const maxTouchPoints = Number.isFinite(navigatorObject?.maxTouchPoints)
    ? navigatorObject.maxTouchPoints
    : 0;
  return maxTouchPoints > 0 || "ontouchstart" in (windowObject || {});
}

export function detectInputSource({
  interactionMode,
  navigatorObject = typeof navigator !== "undefined" ? navigator : undefined,
} = {}) {
  const gamepads =
    navigatorObject && typeof navigatorObject.getGamepads === "function"
      ? Array.from(navigatorObject.getGamepads() || []).filter(Boolean)
      : [];

  if (gamepads.length > 0) {
    return RUNTIME_INPUT_SOURCES.GAMEPAD;
  }

  return interactionMode === RUNTIME_INTERACTION_MODES.MOBILE
    ? RUNTIME_INPUT_SOURCES.TOUCH
    : RUNTIME_INPUT_SOURCES.KEYBOARD;
}

export function resolveRuntimePolicy({
  inputModeOverride = INPUT_MODE_OVERRIDES.AUTO,
  viewportWidth = 1440,
  hasTouch = false,
  coarsePointer = false,
  anyCoarsePointer = false,
  safeAreaMode = RUNTIME_SAFE_AREA_MODES.ENABLED,
  navigatorObject = typeof navigator !== "undefined" ? navigator : undefined,
} = {}) {
  const normalizedOverride = Object.values(INPUT_MODE_OVERRIDES).includes(inputModeOverride)
    ? inputModeOverride
    : INPUT_MODE_OVERRIDES.AUTO;
  const safeWidth = Number.isFinite(viewportWidth) ? viewportWidth : 1440;
  const touchFirst = coarsePointer || (anyCoarsePointer && hasTouch);
  const mobileDetected =
    normalizedOverride === INPUT_MODE_OVERRIDES.MOBILE ||
    (normalizedOverride === INPUT_MODE_OVERRIDES.AUTO &&
      ((touchFirst && safeWidth <= TABLET_MAX_WIDTH) || (hasTouch && safeWidth <= PHONE_MAX_WIDTH)));
  const interactionMode = mobileDetected
    ? RUNTIME_INTERACTION_MODES.MOBILE
    : RUNTIME_INTERACTION_MODES.DESKTOP;
  const formFactor =
    interactionMode === RUNTIME_INTERACTION_MODES.DESKTOP
      ? RUNTIME_FORM_FACTORS.DESKTOP
      : safeWidth <= PHONE_MAX_WIDTH
        ? RUNTIME_FORM_FACTORS.PHONE
        : RUNTIME_FORM_FACTORS.TABLET;

  return {
    interactionMode,
    formFactor,
    inputSource: detectInputSource({
      interactionMode,
      navigatorObject,
    }),
    hudMode:
      interactionMode === RUNTIME_INTERACTION_MODES.MOBILE
        ? RUNTIME_HUD_MODES.COMPACT_MOBILE
        : RUNTIME_HUD_MODES.DESKTOP,
    controlPolicy:
      interactionMode === RUNTIME_INTERACTION_MODES.MOBILE
        ? RUNTIME_CONTROL_POLICIES.PLAYER_ONLY
        : RUNTIME_CONTROL_POLICIES.DESKTOP_FULL,
    cameraPolicy:
      interactionMode === RUNTIME_INTERACTION_MODES.MOBILE
        ? RUNTIME_CAMERA_POLICIES.MOBILE_RESTRICTED
        : RUNTIME_CAMERA_POLICIES.FULL,
    safeAreaMode,
    mobileControlsEnabled: interactionMode === RUNTIME_INTERACTION_MODES.MOBILE,
    inputModeOverride: normalizedOverride,
    viewportWidth: safeWidth,
    coarsePointer,
    anyCoarsePointer,
    hasTouch,
  };
}

export function detectRuntimePolicy({
  inputModeOverride = INPUT_MODE_OVERRIDES.AUTO,
  safeAreaMode = RUNTIME_SAFE_AREA_MODES.ENABLED,
  windowObject = typeof window !== "undefined" ? window : undefined,
  navigatorObject = typeof navigator !== "undefined" ? navigator : undefined,
} = {}) {
  const coarsePointer = safeMatchMedia(windowObject, "(pointer: coarse)");
  const anyCoarsePointer = safeMatchMedia(windowObject, "(any-pointer: coarse)");
  const hasTouch = hasTouchCapability(windowObject, navigatorObject);
  const viewportWidth = Number.isFinite(windowObject?.innerWidth) ? windowObject.innerWidth : 1440;

  return resolveRuntimePolicy({
    inputModeOverride,
    viewportWidth,
    hasTouch,
    coarsePointer,
    anyCoarsePointer,
    safeAreaMode,
    navigatorObject,
  });
}
