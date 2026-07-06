import { createElement, useCallback } from "react";
import { createInitialOutfieldAiState, deriveCpuPhaseLabel } from "../../ai/outfieldController";
import {
  COMBO_CONFIG,
  GAME_STATES,
  PLAYER_IDS,
  PLAYER_STAMINA_CONFIG,
  POWER_PLAY_CONFIG,
  SHOT_METER_CONFIG,
  TEAM_IDS,
  TEAM_TWO_PLAYER_IDS,
} from "../../config/gameConfig";
import {
  PUBLIC_CONTROL_TARGETS,
  PUBLIC_INPUT_MODE_OPTIONS,
} from "../../config/publicGameConfig";
import { PUBLIC_GAME_CONFIG } from "../../config/runtimePublicGameConfig";
import { resolveControlledPlayerAnimationState } from "../../playerAnimation";
import MatchOptionsPanel from "../../ui/MatchOptionsPanel";
import {
  ACTIVE_PLAYER_STRENGTHS,
  CAMERA_POV_OPTIONS,
  DIFFICULTY_OPTIONS,
  MOVEMENT_MAPPING_OPTIONS,
  computeKickMultiplier,
  computeMovementSpeed,
  getPlayerProfile,
  getStaminaRatio,
  statusText,
} from "../appHelpers";
import useMobileTutorial from "../useMobileTutorial";

const TEAM_ONE = PUBLIC_GAME_CONFIG.teams.teamOne;
const TEAM_TWO = PUBLIC_GAME_CONFIG.teams.teamTwo;
const APP_TITLE = PUBLIC_GAME_CONFIG.app.title;
const CONTROL_TARGETS = PUBLIC_CONTROL_TARGETS;
const LANDING_SCREENS = { TITLE: "title", MENU: "menu" };

export default function useDerivedAppViewModel({
  activeBoost,
  activeCameraMode,
  activePlayerId,
  activePowerZone,
  activeProfile,
  aiPaceMultiplier,
  availableCameraOptions,
  ballActionCommand,
  ballControlsEnabled,
  ballResetRef,
  ballScale,
  ballSnapshot,
  boostTimeLeftMs,
  cameraNudge,
  cameraPovMode,
  cameraRef,
  cameraSelectionLocked,
  canvasDpr,
  canScore,
  comboMultiplier,
  comboStreak,
  comboTimeLeftMs,
  currentHalf,
  difficulty,
  effectiveControlTarget,
  eventTimeline,
  gameState,
  goalAssignments,
  goalkeeperState,
  halftimeState,
  handleBallActionResolved,
  handleBallSnapshot,
  handleGoal,
  handleKickRelease,
  handleLandingStartMatch,
  handleMobileControlSettingChange,
  handleOutOfBounds,
  handlePossessionChange,
  handlePowerZoneEnter,
  handleShotChargeChange,
  handleShotEvent,
  handleSkipReplay,
  handleTackleResolved,
  inputModeOverride,
  introProgress,
  isMobileInteractionMode,
  isSprintHeld,
  kickoffRef,
  landingScreen,
  lastKickoffRef,
  mapMovementKeyToForce,
  matchEvent,
  matchStarted,
  matchStats,
  mobileControls,
  mobileControlSettings,
  movementMappingMode,
  optionsExpanded,
  outfieldAiStates,
  overlayPulseType,
  pendingRestart,
  playerControlsEnabled,
  playerStates,
  possessionOwnerLabel,
  possessionState,
  prefersReducedMotion,
  qualityMode,
  replayDirectorRef,
  replayFrame,
  replayPresentationActive,
  replayState,
  resolvedRuntimePolicy,
  returnToLandingHub,
  safeResetBall,
  setAiPaceMultiplier,
  setBallScale,
  setCameraPovMode,
  setControlTarget,
  setDifficulty,
  setInputModeOverride,
  setLandingScreen,
  setMovementMappingMode,
  setOptionsExpanded,
  setSoundEnabled,
  shadowMapSize,
  showLandscapeRecommendation,
  shotControlBridgeRef,
  shotMeterState,
  showFullTimePresentation,
  showMobileSettingsPanel,
  showShotMeter,
  skipHalftime,
  skipIntro,
  soundEnabled,
  startHighlightPlaylist,
  tackleCommand,
  teamAttackDirections,
  teamOneScore,
  teamTwoScore,
  timeLeft,
  togglePause,
}) {
  const archivedReplayClips = replayDirectorRef.current.getArchivedClips();
  const aiPacePercent = Math.round(aiPaceMultiplier * 100);
  const shotMeterPercent = Math.round(shotMeterState.chargeRatio * 100);
  const perfectWindowStartPercent = Math.round(SHOT_METER_CONFIG.PERFECT_WINDOW_START * 100);
  const perfectWindowWidthPercent = Math.max(
    0,
    Math.round((SHOT_METER_CONFIG.PERFECT_WINDOW_END - SHOT_METER_CONFIG.PERFECT_WINDOW_START) * 100)
  );
  const comboWarning = comboStreak > 0 && comboTimeLeftMs <= COMBO_CONFIG.HUD_WARNING_MS;
  const activePlayerState = playerStates[activePlayerId] || {
    position: [...activeProfile.startPosition],
    rotation: [...activeProfile.startRotation],
    stamina: activeProfile.staminaMax,
    sprintLocked: false,
  };
  const activeStaminaRatio = getStaminaRatio(activePlayerId, activePlayerState.stamina);
  const activeStaminaPercent = Math.round(activeStaminaRatio * 100);
  const activeMovementSpeed = computeMovementSpeed(
    activeProfile,
    activeStaminaRatio,
    isSprintHeld,
    activePlayerState.sprintLocked
  );
  const activeKickMultiplierFromStamina = computeKickMultiplier(activeProfile, activeStaminaRatio);
  const activePlayerStrength = ACTIVE_PLAYER_STRENGTHS[activePlayerId] || "Balanced";
  const staminaToneClass =
    activeStaminaRatio <= PLAYER_STAMINA_CONFIG.LOW_THRESHOLD_RATIO
      ? "is-low"
      : activeStaminaRatio <= 0.5
        ? "is-medium"
        : "";
  const sprintStatusLabel = activePlayerState.sprintLocked
    ? "LOCKED"
    : isSprintHeld && playerControlsEnabled
      ? "ON"
      : "OFF";
  const playerOneAnimationState = resolveControlledPlayerAnimationState({
    isCharging: shotMeterState.isCharging,
    playerControlsEnabled,
    sprintLocked: activePlayerState.sprintLocked,
    isSprintHeld,
  });
  const primaryOpponentSpawnPosition =
    outfieldAiStates[TEAM_TWO_PLAYER_IDS[0]]?.spawnPosition ||
    getPlayerProfile(TEAM_TWO_PLAYER_IDS[0]).spawnPosition;
  const primaryOpponentAiState =
    outfieldAiStates[TEAM_TWO_PLAYER_IDS[0]] ||
    createInitialOutfieldAiState(primaryOpponentSpawnPosition);
  const cpuPhaseLabel = deriveCpuPhaseLabel({
    teamId: TEAM_IDS.TEAM_TWO,
    possessionState,
    aiStates: TEAM_TWO_PLAYER_IDS.map((playerId) => outfieldAiStates[playerId]),
  });
  const celebrationLevel =
    gameState === GAME_STATES.GOAL_SCORED ? 0.8 : gameState === GAME_STATES.ENDED ? 1 : 0;
  const activeBoostConfig = activeBoost
    ? POWER_PLAY_CONFIG.TYPES[activeBoost.type] || null
    : null;
  const appliedComboMultiplier = activeBoost ? comboMultiplier : 1;
  const speedMultiplier = (activeBoostConfig?.speedMultiplier || 1) * appliedComboMultiplier;
  const shotPowerMultiplier =
    (activeBoostConfig?.shotPowerMultiplier || 1) *
    appliedComboMultiplier *
    activeKickMultiplierFromStamina;
  const controlAssistMultiplier =
    (activeBoostConfig?.controlAssistMultiplier || 1) * appliedComboMultiplier;
  const selectedDifficultyOption =
    DIFFICULTY_OPTIONS.find((option) => option.value === difficulty) || DIFFICULTY_OPTIONS[1];
  const selectedCameraOption =
    availableCameraOptions.find((option) => option.value === cameraPovMode) ||
    availableCameraOptions[0] ||
    CAMERA_POV_OPTIONS[0];
  const selectedControlTargetLabel =
    effectiveControlTarget === CONTROL_TARGETS.PLAYER ? "Player control" : "Ball control";
  const controlFocusDescription =
    effectiveControlTarget === CONTROL_TARGETS.PLAYER
      ? "Player movement and shooting"
      : "Direct ball physics";
  const soundLabel = soundEnabled ? "Sound on" : "Sound off";
  const statusLabel = `Status: ${statusText(gameState)}${replayState.isPlaying ? " | Replay" : ""}`;
  const landscapeRecommendationLabel = "Best played in landscape.";
  const { mobileTutorialOpen, dismissMobileTutorial, openMobileTutorial } = useMobileTutorial({
    isMobileInteractionMode,
    matchStarted,
  });
  const setupSummaryItems = [
    {
      label: "Difficulty",
      value: selectedDifficultyOption.label,
    },
    {
      label: "Camera",
      value: selectedCameraOption.label,
    },
    {
      label: "Control",
      value: selectedControlTargetLabel,
    },
    {
      label: "Audio",
      value: soundLabel,
    },
  ];
  const sharedMatchOptionsPanelProps = {
    aiPaceMultiplier,
    aiPacePercent,
    ballScale,
    cameraOptions: availableCameraOptions,
    cameraPovMode,
    cameraSelectionLocked,
    difficulty,
    difficultyOptions: DIFFICULTY_OPTIONS,
    inputModeOptions: PUBLIC_INPUT_MODE_OPTIONS,
    inputModeOverride,
    movementMappingMode,
    movementMappingOptions: MOVEMENT_MAPPING_OPTIONS,
    onChangeAiPaceMultiplier: setAiPaceMultiplier,
    onChangeBallScale: setBallScale,
    onChangeCameraPovMode: setCameraPovMode,
    onChangeDifficulty: setDifficulty,
    onChangeInputModeOverride: setInputModeOverride,
    onChangeMobileControlSetting: handleMobileControlSettingChange,
    onChangeMovementMappingMode: setMovementMappingMode,
    onChangeSoundEnabled: setSoundEnabled,
    replayActive: replayState.isPlaying,
    selectedCameraLabel: selectedCameraOption.label,
    showDebugToggle: import.meta.env.DEV,
    showMobileSettings: showMobileSettingsPanel,
    soundEnabled,
    mobileControlSettings,
  };
  const renderMatchOptionsPanel = (expanded) =>
    createElement(MatchOptionsPanel, {
      ...sharedMatchOptionsPanelProps,
      optionsExpanded: expanded,
    });
  const advancedOptionsPanel = renderMatchOptionsPanel(false);
  const optionsPanel = optionsExpanded ? renderMatchOptionsPanel(true) : null;
  const helpText = isMobileInteractionMode
    ? "Mobile controls: drag the left stick to move, hold Sprint to burst, hold and release Shoot to strike, tap Pass to combine, and tap Switch or Tackle while defending. Open the pause menu for camera, restart, and advanced options."
    : `${
        effectiveControlTarget === CONTROL_TARGETS.PLAYER
          ? "Controls: Arrow keys move your player. Hold A to sprint. Touch the ball to dribble, hold D to charge, release to kick. Press S to pass to your teammate. Press C to loft a clear into space. Press F to tackle near the ball carrier. Press Tab to switch players when Team One has no possession."
          : "Controls: Arrow keys move the ball and D pops it upward. Switch to Player mode to run the player."
      } Capture power-play zones quickly to build combo multipliers. Press R to skip replay. Camera hotkeys: Q/E cycle POV and 1-8 jumps to camera slots. Movement Mapping lets you force camera-relative or world-relative movement.`;

  const createTestApiSnapshot = useCallback(
    () => ({
      currentHalf,
      runtimePolicy: {
        ...resolvedRuntimePolicy,
      },
      teamAttackDirections: {
        [TEAM_IDS.TEAM_ONE]: teamAttackDirections[TEAM_IDS.TEAM_ONE],
        [TEAM_IDS.TEAM_TWO]: teamAttackDirections[TEAM_IDS.TEAM_TWO],
      },
      goalAssignments: {
        ...goalAssignments,
      },
      gameState,
      activeCameraMode,
      cameraSelectionLocked,
      halftimeState: {
        ...halftimeState,
      },
      replayState: {
        ...replayState,
      },
      archivedReplayCount: replayDirectorRef.current.getArchivedClips().length,
      replayBufferedFrameCount: replayDirectorRef.current.getBufferedFrameCount(),
      mobileControlsEnabled: resolvedRuntimePolicy.mobileControlsEnabled,
      score: {
        teamOne: teamOneScore,
        teamTwo: teamTwoScore,
      },
      activePlayerId,
      possessionState: possessionState
        ? {
            ...possessionState,
          }
        : null,
      ballSnapshot: ballSnapshot
        ? {
            timestampMs: ballSnapshot.timestampMs,
            position: [...ballSnapshot.position],
            velocity: [...ballSnapshot.velocity],
            mode: ballSnapshot.mode,
            possession: ballSnapshot.possession ? { ...ballSnapshot.possession } : null,
          }
        : null,
      pendingBallAction: ballActionCommand
        ? {
            id: ballActionCommand.id,
            type: ballActionCommand.type,
            actorId: ballActionCommand.actorId,
            targetPlayerId: ballActionCommand.targetPlayerId || null,
          }
        : null,
      pendingRestart: pendingRestart
        ? {
            ...pendingRestart,
            spotPosition: [...pendingRestart.spotPosition],
            receiverPosition: Array.isArray(pendingRestart.receiverPosition)
              ? [...pendingRestart.receiverPosition]
              : null,
          }
        : null,
      eventTimeline: eventTimeline.map((event) => ({
        id: event.id,
        type: event.type,
        teamId: event.teamId || null,
      })),
      lastKickoff: lastKickoffRef.current ? { ...lastKickoffRef.current } : null,
      outfieldAiStates: TEAM_TWO_PLAYER_IDS.reduce((result, playerId) => {
        const aiState = outfieldAiStates[playerId];
        if (!aiState) {
          return result;
        }

        result[playerId] = {
          mode: aiState.mode,
          assignment: aiState.assignment || null,
          targetPlayerId: aiState.targetPlayerId || null,
          phase: aiState.phase,
          targetPosition: Array.isArray(aiState.targetPosition) ? [...aiState.targetPosition] : null,
        };
        return result;
      }, {}),
      playerStates: PLAYER_IDS.reduce((result, playerId) => {
        const profile = getPlayerProfile(playerId);
        const state = playerStates[playerId];
        result[playerId] = {
          position: [...(state?.position || profile.startPosition)],
          rotation: [...(state?.rotation || profile.startRotation)],
        };
        return result;
      }, {}),
    }),
    [
      activeCameraMode,
      activePlayerId,
      ballActionCommand,
      ballSnapshot,
      cameraSelectionLocked,
      currentHalf,
      eventTimeline,
      gameState,
      goalAssignments,
      halftimeState,
      lastKickoffRef,
      outfieldAiStates,
      pendingRestart,
      playerStates,
      possessionState,
      replayDirectorRef,
      replayState,
      resolvedRuntimePolicy,
      teamAttackDirections,
      teamOneScore,
      teamTwoScore,
    ]
  );

  return {
    createTestApiSnapshot,
    endMatch: {
      highlightCount: archivedReplayClips.length,
      onRestartMatch: returnToLandingHub,
      onWatchHighlights: startHighlightPlaylist,
      teamOne: TEAM_ONE,
      teamOneScore,
      teamTwo: TEAM_TWO,
      teamTwoScore,
    },
    hud: {
      activeBoost,
      activeMovementSpeed,
      activePlayerStrength,
      activeProfile,
      activeStaminaPercent,
      appTitle: APP_TITLE,
      appliedComboMultiplier,
      boostTimeLeftMs,
      comboMultiplier,
      comboStreak,
      comboTimeLeftMs,
      comboWarning,
      controlTarget: effectiveControlTarget,
      controlTargets: CONTROL_TARGETS,
      cpuPhaseLabel,
      difficulty,
      eventTimeline,
      gameState,
      halftimeState,
      handleSkipReplay,
      helpText,
      matchEvent,
      matchStarted,
      matchStats,
      mobileControls,
      mobileControlSettings,
      mobileTutorialOpen,
      landscapeRecommendationLabel,
      onDismissMobileTutorial: dismissMobileTutorial,
      onOpenMobileTutorial: openMobileTutorial,
      onResetBall: () => safeResetBall(),
      onSelectBallControl: () => setControlTarget(CONTROL_TARGETS.BALL),
      onSelectPlayerControl: () => setControlTarget(CONTROL_TARGETS.PLAYER),
      onToggleOptions: () => setOptionsExpanded((current) => !current),
      optionsExpanded,
      optionsPanel,
      overlayPulseType,
      perfectWindowStartPercent,
      perfectWindowWidthPercent,
      playerControlsEnabled,
      possessionOwnerLabel,
      possessionState,
      primaryOpponentAiState,
      replayState,
      returnToLandingHub,
      runtimePolicy: resolvedRuntimePolicy,
      showLandscapeRecommendation,
      shotMeterPercent,
      shotMeterState,
      showFullTimePresentation,
      showShotMeter,
      skipHalftime,
      skipIntro,
      sprintStatusLabel,
      staminaToneClass,
      statusLabel,
      teamOne: TEAM_ONE,
      teamOneScore,
      teamTwo: TEAM_TWO,
      teamTwoScore,
      timeLeft,
      togglePause,
    },
    landing: {
      appTitle: APP_TITLE,
      allowBallControl: !isMobileInteractionMode,
      cameraOptions: availableCameraOptions,
      cameraPovMode,
      cameraSelectionLocked,
      controlFocusDescription,
      controlTarget: effectiveControlTarget,
      controlTargets: CONTROL_TARGETS,
      difficulty,
      difficultyOptions: DIFFICULTY_OPTIONS,
      isMobileLayout: isMobileInteractionMode,
      landingScreen,
      onBackToTitle: () => setLandingScreen(LANDING_SCREENS.TITLE),
      onOpenMenu: () => setLandingScreen(LANDING_SCREENS.MENU),
      onSelectCamera: setCameraPovMode,
      onSelectControlTarget: setControlTarget,
      onSelectDifficulty: setDifficulty,
      onStartMatch: handleLandingStartMatch,
      optionsPanel: advancedOptionsPanel,
      selectedCameraLabel: selectedCameraOption.label,
      selectedDifficultyDetail: selectedDifficultyOption.detail,
      setupSummaryItems,
      showLandscapeRecommendation,
      statusLabel,
      teamOneName: TEAM_ONE.name,
      teamTwoName: TEAM_TWO.name,
    },
    scene: {
      activeCameraMode,
      activePlayerId,
      activePowerZone,
      ballActionCommand,
      ballControlsEnabled,
      ballResetRef,
      ballScale,
      ballSnapshot,
      canvasDpr,
      cameraNudge,
      cameraPresentation: {
        useMobileLandscapeFraming:
          resolvedRuntimePolicy.mobileControlsEnabled &&
          resolvedRuntimePolicy.orientation === "landscape",
      },
      cameraRef,
      cameraSelectionLocked,
      canScore,
      celebrationLevel,
      controlAssistMultiplier,
      gameState,
      goalAssignments,
      goalkeeperState,
      handleBallActionResolved,
      handleBallSnapshot,
      handleGoal,
      handleKickRelease,
      handleOutOfBounds,
      handlePowerZoneEnter,
      handlePossessionChange,
      handleShotChargeChange,
      handleShotEvent,
      handleTackleResolved,
      introProgress,
      isSprintHeld,
      kickoffRef,
      mapMovementKeyToForce,
      matchStarted,
      outfieldAiStates,
      playerControlsEnabled,
      playerOneAnimationState,
      playerStates,
      prefersReducedMotion,
      replayFrame,
      replayPresentationActive,
      replayState,
      showReplayWorldLabel: !resolvedRuntimePolicy.mobileControlsEnabled,
      shotControlBridgeRef,
      shadowMapSize,
      shotPowerMultiplier,
      speedMultiplier,
      tackleCommand,
      teamOne: TEAM_ONE,
      teamTwo: TEAM_TWO,
    },
    shellProps: {
      prefersReducedMotion,
      qualityMode,
      runtimePolicy: resolvedRuntimePolicy,
    },
    showFullTimePresentation,
    showLanding: !matchStarted,
  };
}
