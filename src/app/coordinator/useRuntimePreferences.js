import { useCallback, useEffect } from "react";
import { CAMERA_CONFIG, GAME_STATES, REPLAY_CONFIG } from "../../config/gameConfig";
import { PUBLIC_CONTROL_TARGETS } from "../../config/publicGameConfig";
import { RUNTIME_INTERACTION_MODES, RUNTIME_ORIENTATIONS } from "../../runtime/runtimePolicy";
import { CAMERA_POV_OPTIONS } from "../appHelpers";

const CONTROL_TARGETS = PUBLIC_CONTROL_TARGETS;
const MOBILE_SAFE_CAMERA_FALLBACK = CAMERA_CONFIG.MODES.BROADCAST_WIDE;

export default function useRuntimePreferences({
  cameraPovMode,
  controlTarget,
  gameState,
  halftimeState,
  inputModeOverride,
  qualityMode,
  replayState,
  resolvedRuntimePolicy,
  setCameraPovMode,
  setControlTarget,
  setMobileControlSettings,
}) {
  const replayActive = replayState.isPlaying;
  const highlightReplayActive =
    replayState.source === "highlights" && replayState.mode !== REPLAY_CONFIG.STATE.IDLE;
  const replayPresentationActive = replayState.isPlaying || highlightReplayActive;
  const fullTimePresentationActive = gameState === GAME_STATES.ENDED;
  const halftimePresentationActive = gameState === GAME_STATES.HALFTIME || halftimeState.active;
  const idleLandingActive = gameState === GAME_STATES.IDLE;
  const isMobileInteractionMode =
    resolvedRuntimePolicy.interactionMode === RUNTIME_INTERACTION_MODES.MOBILE;
  const availableCameraOptions = isMobileInteractionMode
    ? CAMERA_POV_OPTIONS.filter((option) => option.value !== CAMERA_CONFIG.MODES.FREE_ROAM)
    : CAMERA_POV_OPTIONS;
  const activeCameraMode = replayPresentationActive
    ? CAMERA_CONFIG.MODES.REPLAY
    : halftimePresentationActive
      ? CAMERA_CONFIG.MODES.HALFTIME
      : fullTimePresentationActive
        ? CAMERA_CONFIG.MODES.END_ORBIT
        : idleLandingActive
          ? CAMERA_CONFIG.MODES.LANDING_HERO
          : cameraPovMode;
  const cameraSelectionLocked =
    fullTimePresentationActive || replayPresentationActive || halftimePresentationActive;
  const controlsEnabled = gameState === GAME_STATES.IN_PLAY && !replayPresentationActive;
  const effectiveControlTarget = isMobileInteractionMode ? CONTROL_TARGETS.PLAYER : controlTarget;
  const ballControlsEnabled = controlsEnabled && effectiveControlTarget === CONTROL_TARGETS.BALL;
  const playerControlsEnabled = controlsEnabled && effectiveControlTarget === CONTROL_TARGETS.PLAYER;
  const canScore = gameState === GAME_STATES.IN_PLAY && !replayPresentationActive;
  const matchStarted = gameState !== GAME_STATES.IDLE;
  const showFullTimePresentation = fullTimePresentationActive && !highlightReplayActive;
  const showShotMeter = effectiveControlTarget === CONTROL_TARGETS.PLAYER;
  const showMobileSettingsPanel =
    isMobileInteractionMode || inputModeOverride === RUNTIME_INTERACTION_MODES.MOBILE;
  const showLandscapeRecommendation =
    isMobileInteractionMode &&
    resolvedRuntimePolicy.orientation === RUNTIME_ORIENTATIONS.PORTRAIT;
  const canvasDpr = qualityMode === "mobile" ? [1, 1.2] : [1, 1.5];
  const shadowMapSize = qualityMode === "mobile" ? 512 : 1024;

  const handleMobileControlSettingChange = useCallback((settingKey, nextValue) => {
    setMobileControlSettings((current) => ({
      ...current,
      [settingKey]: nextValue,
    }));
  }, [setMobileControlSettings]);

  useEffect(() => {
    if (!isMobileInteractionMode) {
      return;
    }

    if (controlTarget !== CONTROL_TARGETS.PLAYER) {
      setControlTarget(CONTROL_TARGETS.PLAYER);
    }

    if (cameraPovMode === CAMERA_CONFIG.MODES.FREE_ROAM) {
      setCameraPovMode(MOBILE_SAFE_CAMERA_FALLBACK);
    }
  }, [cameraPovMode, controlTarget, isMobileInteractionMode, setCameraPovMode, setControlTarget]);

  return {
    activeCameraMode,
    availableCameraOptions,
    ballControlsEnabled,
    cameraSelectionLocked,
    canvasDpr,
    canScore,
    controlsEnabled,
    effectiveControlTarget,
    handleMobileControlSettingChange,
    isMobileInteractionMode,
    matchStarted,
    playerControlsEnabled,
    replayActive,
    replayPresentationActive,
    shadowMapSize,
    showLandscapeRecommendation,
    showFullTimePresentation,
    showMobileSettingsPanel,
    showShotMeter,
  };
}
