import { useCallback, useEffect, useRef, useState } from "react";
import {
  GAME_STATES,
  MATCH_DURATION_SECONDS,
  OUTFIELD_ROSTER,
  REPLAY_CONFIG,
} from "../../config/gameConfig";
import { PUBLIC_GAME_CONFIG } from "../../config/runtimePublicGameConfig";
import { createOutfieldRosterForAttackDirections } from "../../match/teamDirections";
import { createReplayDirector } from "../../replay/ReplayDirector";
import { detectRuntimePolicy } from "../../runtime/runtimePolicy";
import {
  INITIAL_TEAM_ATTACK_DIRECTIONS,
  createInitialCameraState,
  createInitialGoalkeeperStates,
  createInitialOutfieldAiStates,
  createInitialPlayerStates,
  createInitialReplayState,
  createInitialTeamAttackMemory,
  createShotMeterState,
  detectQualityMode,
  isCpuBallActionCommand,
} from "../appHelpers";

const MOBILE_CONTROL_SETTINGS_DEFAULTS = Object.freeze({
  leftHandedMode: false,
  controlOpacity: "medium",
  controlSize: "medium",
  joystickMode: "fixed",
  showDebugOverlay: false,
  showLabels: true,
  vibrationEnabled: false,
});

export default function useAppBootstrap() {
  const [difficulty, setDifficulty] = useState(() => PUBLIC_GAME_CONFIG.defaults.difficulty);
  const [aiPaceMultiplier, setAiPaceMultiplier] = useState(
    () => PUBLIC_GAME_CONFIG.defaults.aiPaceMultiplier
  );
  const [ballScale, setBallScale] = useState(() => PUBLIC_GAME_CONFIG.defaults.ballScale);
  const [teamOneScore, setTeamOneScore] = useState(0);
  const [teamTwoScore, setTeamTwoScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(MATCH_DURATION_SECONDS);
  const [currentHalf, setCurrentHalf] = useState(1);
  const [gameState, setGameState] = useState(GAME_STATES.IDLE);
  const [introProgress, setIntroProgress] = useState(0);
  const [activePowerZone, setActivePowerZone] = useState(null);
  const [activeBoost, setActiveBoost] = useState(null);
  const [boostTimeLeftMs, setBoostTimeLeftMs] = useState(0);
  const [controlTarget, setControlTarget] = useState(
    () => PUBLIC_GAME_CONFIG.defaults.controlTarget
  );
  const [inputModeOverride, setInputModeOverride] = useState(
    () => PUBLIC_GAME_CONFIG.defaults.inputModeOverride
  );
  const [cameraPovMode, setCameraPovMode] = useState(() => PUBLIC_GAME_CONFIG.defaults.cameraMode);
  const [movementMappingMode, setMovementMappingMode] = useState(
    () => PUBLIC_GAME_CONFIG.defaults.movementMappingMode
  );
  const [landingScreen, setLandingScreen] = useState("title");
  const [optionsExpanded, setOptionsExpanded] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => PUBLIC_GAME_CONFIG.defaults.soundEnabled);
  const [playerStates, setPlayerStates] = useState(() =>
    createInitialPlayerStates(INITIAL_TEAM_ATTACK_DIRECTIONS)
  );
  const [isSprintHeld, setIsSprintHeld] = useState(false);
  const [shotMeterState, setShotMeterState] = useState(() => createShotMeterState());
  const [comboStreak, setComboStreak] = useState(0);
  const [comboMultiplier, setComboMultiplier] = useState(1);
  const [comboTimeLeftMs, setComboTimeLeftMs] = useState(0);
  const [overlayPulseType, setOverlayPulseType] = useState(null);
  const [cameraNudge, setCameraNudge] = useState([0, 0, 0]);
  const [qualityMode, setQualityMode] = useState(() => detectQualityMode());
  const [resolvedRuntimePolicy, setResolvedRuntimePolicy] = useState(() =>
    detectRuntimePolicy({
      inputModeOverride: PUBLIC_GAME_CONFIG.defaults.inputModeOverride,
    })
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [mobileControlSettings, setMobileControlSettings] = useState(
    MOBILE_CONTROL_SETTINGS_DEFAULTS
  );
  const [outfieldAiStates, setOutfieldAiStates] = useState(() =>
    createInitialOutfieldAiStates(
      createOutfieldRosterForAttackDirections(OUTFIELD_ROSTER, INITIAL_TEAM_ATTACK_DIRECTIONS)
    )
  );
  const [goalkeeperState, setGoalkeeperState] = useState(() =>
    createInitialGoalkeeperStates(INITIAL_TEAM_ATTACK_DIRECTIONS)
  );
  const [, setCameraState] = useState(() => createInitialCameraState());
  const [replayState, setReplayState] = useState(() => createInitialReplayState(REPLAY_CONFIG));
  const [replayFrame, setReplayFrame] = useState(null);
  const [ballSnapshot, setBallSnapshot] = useState(null);
  const [ballActionCommand, setBallActionCommand] = useState(null);
  const [tackleCommand, setTackleCommand] = useState(null);
  const [pendingRestart, setPendingRestart] = useState(null);

  const ballResetRef = useRef(null);
  const kickoffRef = useRef(null);
  const cameraRef = useRef(null);
  const cameraTelemetryRef = useRef(createInitialCameraState());
  const replayDirectorRef = useRef(createReplayDirector());
  const goalCooldownUntilRef = useRef(0);
  const goalResetTimeoutRef = useRef(null);
  const powerZoneSpawnTimeoutRef = useRef(null);
  const powerZoneExpireTimeoutRef = useRef(null);
  const boostExpireTimeoutRef = useRef(null);
  const halftimeTriggeredRef = useRef(false);
  const overlayPulseTimeoutRef = useRef(null);
  const cameraNudgeTimeoutRef = useRef(null);
  const comboExpiresAtRef = useRef(0);
  const comboPauseRemainingRef = useRef(0);
  const comboStreakRef = useRef(0);
  const lastPlayerSwitchAtRef = useRef(0);
  const passCooldownUntilRef = useRef(0);
  const lobClearCooldownUntilRef = useRef(0);
  const tackleCooldownUntilRef = useRef(0);
  const aiLastUpdateAtRef = useRef(0);
  const goalkeeperLastUpdateAtRef = useRef(0);
  const lastPossessionTickAtRef = useRef(0);
  const pendingControlTransferRef = useRef(null);
  const pendingKickoffRef = useRef(null);
  const kickoffCommandTimeoutRef = useRef(null);
  const keeperPuntSequenceRef = useRef(null);
  const lastKickoffRef = useRef(null);
  const startKickoffRestartRef = useRef(() => {});
  const resetReplayPresentationStateRef = useRef(() => {});
  const teamAttackMemoryRef = useRef(createInitialTeamAttackMemory());
  const ballActionCommandRef = useRef(null);
  const queueBallActionCommandRef = useRef((nextCommand) => {
    setBallActionCommand(nextCommand);
    return true;
  });
  const playerControlBridgeRef = useRef(null);
  const playerInputRef = useRef({
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
  });
  const shotControlBridgeRef = useRef(null);
  const touchMovementVectorRef = useRef({ x: 0, z: 0 });

  const triggerOverlayPulse = useCallback(
    (pulseType) => {
      if (prefersReducedMotion) {
        return;
      }

      setOverlayPulseType(pulseType);
      if (overlayPulseTimeoutRef.current) {
        clearTimeout(overlayPulseTimeoutRef.current);
      }

      overlayPulseTimeoutRef.current = setTimeout(() => {
        setOverlayPulseType(null);
      }, 320);
    },
    [prefersReducedMotion]
  );

  const triggerCameraNudge = useCallback(
    (strength = 1) => {
      if (prefersReducedMotion) {
        return;
      }

      const amplitude = (qualityMode === "mobile" ? 0.75 : 1.2) * strength;
      setCameraNudge([
        (Math.random() - 0.5) * amplitude,
        (Math.random() - 0.5) * amplitude * 0.65,
        (Math.random() - 0.5) * amplitude,
      ]);

      if (cameraNudgeTimeoutRef.current) {
        clearTimeout(cameraNudgeTimeoutRef.current);
      }

      cameraNudgeTimeoutRef.current = setTimeout(() => {
        setCameraNudge([0, 0, 0]);
      }, 220);
    },
    [prefersReducedMotion, qualityMode]
  );

  const clearComboState = useCallback(() => {
    comboExpiresAtRef.current = 0;
    comboPauseRemainingRef.current = 0;
    comboStreakRef.current = 0;
    setComboStreak(0);
    setComboMultiplier(1);
    setComboTimeLeftMs(0);
  }, []);

  const safeResetBall = useCallback((resetOptions = null) => {
    ballResetRef.current?.(resetOptions);
  }, []);

  const clearOutfieldAttackMemory = useCallback(() => {
    teamAttackMemoryRef.current = createInitialTeamAttackMemory();
  }, []);

  const clearCpuAutomationState = useCallback(() => {
    clearOutfieldAttackMemory();
    setBallActionCommand((currentCommand) =>
      isCpuBallActionCommand(currentCommand) ? null : currentCommand
    );
  }, [clearOutfieldAttackMemory]);

  const clearPlayerInput = useCallback(() => {
    playerInputRef.current.ArrowUp = false;
    playerInputRef.current.ArrowDown = false;
    playerInputRef.current.ArrowLeft = false;
    playerInputRef.current.ArrowRight = false;
  }, []);

  const resetActionCooldowns = useCallback(() => {
    passCooldownUntilRef.current = 0;
    lobClearCooldownUntilRef.current = 0;
    tackleCooldownUntilRef.current = 0;
  }, []);

  useEffect(
    () => () => {
      if (goalResetTimeoutRef.current) {
        clearTimeout(goalResetTimeoutRef.current);
        goalResetTimeoutRef.current = null;
      }

      if (overlayPulseTimeoutRef.current) {
        clearTimeout(overlayPulseTimeoutRef.current);
        overlayPulseTimeoutRef.current = null;
      }

      if (cameraNudgeTimeoutRef.current) {
        clearTimeout(cameraNudgeTimeoutRef.current);
        cameraNudgeTimeoutRef.current = null;
      }
    },
    []
  );

  return {
    activeBoost,
    activePowerZone,
    aiLastUpdateAtRef,
    aiPaceMultiplier,
    ballActionCommand,
    ballActionCommandRef,
    ballResetRef,
    ballScale,
    ballSnapshot,
    boostExpireTimeoutRef,
    boostTimeLeftMs,
    cameraNudge,
    cameraPovMode,
    cameraRef,
    cameraTelemetryRef,
    clearComboState,
    clearCpuAutomationState,
    clearPlayerInput,
    comboExpiresAtRef,
    comboMultiplier,
    comboPauseRemainingRef,
    comboStreak,
    comboStreakRef,
    comboTimeLeftMs,
    controlTarget,
    currentHalf,
    difficulty,
    gameState,
    goalCooldownUntilRef,
    goalResetTimeoutRef,
    goalkeeperLastUpdateAtRef,
    goalkeeperState,
    halftimeTriggeredRef,
    inputModeOverride,
    introProgress,
    isSprintHeld,
    kickoffCommandTimeoutRef,
    kickoffRef,
    keeperPuntSequenceRef,
    landingScreen,
    lastKickoffRef,
    lastPlayerSwitchAtRef,
    lastPossessionTickAtRef,
    lobClearCooldownUntilRef,
    mobileControlSettings,
    movementMappingMode,
    optionsExpanded,
    outfieldAiStates,
    overlayPulseType,
    passCooldownUntilRef,
    pendingControlTransferRef,
    pendingKickoffRef,
    pendingRestart,
    playerControlBridgeRef,
    playerInputRef,
    playerStates,
    powerZoneExpireTimeoutRef,
    powerZoneSpawnTimeoutRef,
    prefersReducedMotion,
    qualityMode,
    queueBallActionCommandRef,
    replayDirectorRef,
    replayFrame,
    replayState,
    resetActionCooldowns,
    resetReplayPresentationStateRef,
    resolvedRuntimePolicy,
    safeResetBall,
    setActiveBoost,
    setActivePowerZone,
    setAiPaceMultiplier,
    setBallActionCommand,
    setBallScale,
    setBallSnapshot,
    setBoostTimeLeftMs,
    setCameraNudge,
    setCameraPovMode,
    setCameraState,
    setComboMultiplier,
    setComboStreak,
    setComboTimeLeftMs,
    setControlTarget,
    setCurrentHalf,
    setDifficulty,
    setGameState,
    setGoalkeeperState,
    setInputModeOverride,
    setIntroProgress,
    setIsSprintHeld,
    setLandingScreen,
    setMobileControlSettings,
    setMovementMappingMode,
    setOptionsExpanded,
    setOverlayPulseType,
    setOutfieldAiStates,
    setPendingRestart,
    setPlayerStates,
    setPrefersReducedMotion,
    setQualityMode,
    setReplayFrame,
    setReplayState,
    setResolvedRuntimePolicy,
    setShotMeterState,
    setSoundEnabled,
    setTackleCommand,
    setTeamOneScore,
    setTeamTwoScore,
    setTimeLeft,
    shotControlBridgeRef,
    shotMeterState,
    soundEnabled,
    startKickoffRestartRef,
    tackleCommand,
    tackleCooldownUntilRef,
    teamAttackMemoryRef,
    teamOneScore,
    teamTwoScore,
    timeLeft,
    touchMovementVectorRef,
    triggerCameraNudge,
    triggerOverlayPulse,
  };
}
