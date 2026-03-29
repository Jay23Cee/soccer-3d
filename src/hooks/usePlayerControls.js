import { useCallback, useEffect } from "react";
import {
  buildLobClearCommand,
  buildPassCommand,
  buildTackleCommand,
} from "../input/playerCommands";
import {
  mapArrowStateToWorldDirection,
  mapInputVectorToWorldDirection,
  mapSingleArrowKeyToWorldForce,
} from "../input/movementMapping";
import {
  PLAYER_LOB_CLEAR_CONFIG,
  PLAYER_PASS_CONFIG,
  PLAYER_SWITCH_CONFIG,
  PLAYER_TACKLE_CONFIG,
  TEAM_IDS,
} from "../config/gameConfig";
import {
  clamp,
  clampStamina,
  computeMovementSpeed,
  createShotMeterState,
  getStaminaRatio,
} from "../app/appHelpers";

const PLAYER_SPRINT_KEY = "a";

export default function usePlayerControls({
  activePlayerId,
  cameraPovMode,
  cameraSelectionLocked,
  cameraTelemetryRef,
  cameraPovOptions,
  getNextTeamOnePlayerId,
  getPlayerProfile,
  handleSkipReplay,
  halftimeCanSkip,
  isEditableElement,
  isSprintHeld,
  lastPlayerSwitchAtRef,
  lobClearCooldownUntilRef,
  mapMovementMode,
  mobileControlBridgeRef,
  nowMs,
  pendingControlTransferRef,
  passCooldownUntilRef,
  playerBounds,
  playerControlsEnabled,
  playerInputRef,
  playerStates,
  possessionState,
  queueBallActionCommandRef,
  replayCanSkip,
  selectBestTeamOneDefender,
  setActivePlayerId,
  setBallActionCommand,
  setCameraPovMode,
  setIsSprintHeld,
  setPlayerStates,
  setShotMeterState,
  setTackleCommand,
  skipHalftime,
  tackleCooldownUntilRef,
  tackleCommand,
  touchMovementVectorRef,
}) {
  const clearPlayerInput = useCallback(() => {
    playerInputRef.current.ArrowUp = false;
    playerInputRef.current.ArrowDown = false;
    playerInputRef.current.ArrowLeft = false;
    playerInputRef.current.ArrowRight = false;
  }, []);

  const clearTouchMovementVector = useCallback(() => {
    if (!touchMovementVectorRef?.current) {
      return;
    }

    touchMovementVectorRef.current = { x: 0, z: 0 };
  }, [touchMovementVectorRef]);

  const resetActionCooldowns = useCallback(() => {
    passCooldownUntilRef.current = 0;
    lobClearCooldownUntilRef.current = 0;
    tackleCooldownUntilRef.current = 0;
  }, []);

  const clearAllMovementInputs = useCallback(() => {
    clearPlayerInput();
    clearTouchMovementVector();
  }, [clearPlayerInput, clearTouchMovementVector]);

  const movePlayer = useCallback(
    (deltaSeconds) => {
      const input = playerInputRef.current;
      const mappingContext = {
        overrideMode: mapMovementMode,
        cameraMode: cameraPovMode,
        cameraState: cameraTelemetryRef.current,
      };
      const touchVector = touchMovementVectorRef?.current;
      const hasTouchVector =
        Math.abs(Number.isFinite(touchVector?.x) ? touchVector.x : 0) > 0.0001 ||
        Math.abs(Number.isFinite(touchVector?.z) ? touchVector.z : 0) > 0.0001;
      const mappedDirection = hasTouchVector
        ? mapInputVectorToWorldDirection(touchVector, mappingContext)
        : mapArrowStateToWorldDirection(input, mappingContext);
      const directionX = mappedDirection[0];
      const directionZ = mappedDirection[2];

      const isMoving = directionX !== 0 || directionZ !== 0;

      setPlayerStates((currentStates) => {
        const currentPlayerState = currentStates[activePlayerId];
        if (!currentPlayerState) {
          return currentStates;
        }

        const profile = getPlayerProfile(activePlayerId);
        const currentPosition = currentPlayerState.position;
        const currentRotation = currentPlayerState.rotation;
        const currentStamina = currentPlayerState.stamina;
        const currentStaminaRatio = getStaminaRatio(activePlayerId, currentStamina);
        const isSprinting = isMoving && isSprintHeld && !currentPlayerState.sprintLocked;
        const movementSpeed = computeMovementSpeed(
          profile,
          currentStaminaRatio,
          isSprinting,
          currentPlayerState.sprintLocked
        );

        let nextPosition = currentPosition;
        let nextRotation = currentRotation;

        if (isMoving) {
          const nextYaw = Math.atan2(directionX, directionZ);
          const nextX = clamp(
            currentPosition[0] + directionX * movementSpeed * deltaSeconds,
            -playerBounds.x,
            playerBounds.x
          );
          const nextZ = clamp(
            currentPosition[2] + directionZ * movementSpeed * deltaSeconds,
            -playerBounds.z,
            playerBounds.z
          );

          if (nextX !== currentPosition[0] || nextZ !== currentPosition[2]) {
            nextPosition = [nextX, profile.startPosition[1], nextZ];
          }

          if (Math.abs(currentRotation[1] - nextYaw) >= 0.0001) {
            nextRotation = [0, nextYaw, 0];
          }
        }

        let nextStamina = currentStamina;
        if (isSprinting) {
          nextStamina = clampStamina(
            activePlayerId,
            currentStamina - profile.staminaDrainPerSecSprint * deltaSeconds
          );
        } else {
          nextStamina = clampStamina(
            activePlayerId,
            currentStamina + profile.staminaRegenPerSec * deltaSeconds
          );
        }

        let nextSprintLocked = currentPlayerState.sprintLocked;
        const nextStaminaRatio = getStaminaRatio(activePlayerId, nextStamina);
        if (nextStamina <= 0.0001) {
          nextSprintLocked = true;
        } else if (nextSprintLocked && nextStaminaRatio >= 0.34) {
          nextSprintLocked = false;
        }

        const staminaChanged = Math.abs(nextStamina - currentStamina) > 0.0001;
        const positionChanged = nextPosition !== currentPosition;
        const rotationChanged = nextRotation !== currentRotation;
        const sprintLockChanged = nextSprintLocked !== currentPlayerState.sprintLocked;

        if (!staminaChanged && !positionChanged && !rotationChanged && !sprintLockChanged) {
          return currentStates;
        }

        return {
          ...currentStates,
          [activePlayerId]: {
            ...currentPlayerState,
            position: nextPosition,
            rotation: nextRotation,
            stamina: nextStamina,
            sprintLocked: nextSprintLocked,
          },
        };
      });
    },
    [
      activePlayerId,
      cameraPovMode,
      cameraSelectionLocked,
      getPlayerProfile,
      isSprintHeld,
      mapMovementMode,
      playerBounds.x,
      playerBounds.z,
      setPlayerStates,
      touchMovementVectorRef,
    ]
  );

  const mapMovementKeyToForce = useCallback(
    (key, magnitude) =>
      mapSingleArrowKeyToWorldForce(key, magnitude, {
        overrideMode: mapMovementMode,
        cameraMode: cameraPovMode,
        cameraState: cameraTelemetryRef.current,
      }),
    [cameraPovMode, cameraTelemetryRef, mapMovementMode]
  );

  const triggerPass = useCallback(() => {
    if (
      !playerControlsEnabled ||
      possessionState?.teamId !== TEAM_IDS.TEAM_ONE ||
      possessionState?.playerId !== activePlayerId
    ) {
      return;
    }

    const now = nowMs();
    if (now < passCooldownUntilRef.current) {
      return;
    }

    const receiverId = getNextTeamOnePlayerId(activePlayerId);
    if (receiverId === activePlayerId) {
      return;
    }

    const passerState = playerStates[activePlayerId];
    const receiverState = playerStates[receiverId];
    if (!passerState || !receiverState) {
      return;
    }

    const command = buildPassCommand({
      actorId: activePlayerId,
      receiverId,
      receiverPosition: receiverState.position,
      nowMs: now,
    });
      const queued = queueBallActionCommandRef.current(command);
      if (!queued) {
        return;
      }

    pendingControlTransferRef.current = {
      commandId: command.id,
      receiverId,
    };
    passCooldownUntilRef.current = now + PLAYER_PASS_CONFIG.COOLDOWN_MS;
  }, [
    activePlayerId,
    getNextTeamOnePlayerId,
    nowMs,
    pendingControlTransferRef,
    playerControlsEnabled,
    playerStates,
    possessionState?.playerId,
    possessionState?.teamId,
    queueBallActionCommandRef,
  ]);

  const triggerLobClear = useCallback(() => {
    if (
      !playerControlsEnabled ||
      possessionState?.teamId !== TEAM_IDS.TEAM_ONE ||
      possessionState?.playerId !== activePlayerId
    ) {
      return;
    }

    const now = nowMs();
    if (now < lobClearCooldownUntilRef.current) {
      return;
    }

    const actorState = playerStates[activePlayerId];
    if (!actorState) {
      return;
    }

    setBallActionCommand(
      buildLobClearCommand({
        actorId: activePlayerId,
        actorPosition: actorState.position,
        actorRotation: actorState.rotation,
        nowMs: now,
        teamId: TEAM_IDS.TEAM_ONE,
      })
    );
    lobClearCooldownUntilRef.current = now + PLAYER_LOB_CLEAR_CONFIG.COOLDOWN_MS;
  }, [
    activePlayerId,
    nowMs,
    playerControlsEnabled,
    playerStates,
    possessionState?.playerId,
    possessionState?.teamId,
    setBallActionCommand,
  ]);

  const triggerTackle = useCallback(() => {
    if (
      !playerControlsEnabled ||
      possessionState?.teamId !== TEAM_IDS.TEAM_TWO ||
      !activePlayerId ||
      tackleCommand?.id
    ) {
      return;
    }

    const now = nowMs();
    if (now < tackleCooldownUntilRef.current) {
      return;
    }

    tackleCooldownUntilRef.current = now + PLAYER_TACKLE_CONFIG.COOLDOWN_MS;
    setTackleCommand(
      buildTackleCommand({
        actorId: activePlayerId,
        carrierId: possessionState.playerId,
        nowMs: now,
      })
    );
  }, [
    activePlayerId,
    nowMs,
    playerControlsEnabled,
    possessionState?.playerId,
    possessionState?.teamId,
    setTackleCommand,
    tackleCommand?.id,
  ]);

  const triggerPlayerSwitch = useCallback(() => {
    if (!playerControlsEnabled) {
      return;
    }
    if (possessionState?.teamId === TEAM_IDS.TEAM_ONE) {
      return;
    }
    const now = nowMs();
    if (now - lastPlayerSwitchAtRef.current < PLAYER_SWITCH_CONFIG.COOLDOWN_MS) {
      return;
    }
    setActivePlayerId((current) => selectBestTeamOneDefender(current));
    lastPlayerSwitchAtRef.current = now;
  }, [
    lastPlayerSwitchAtRef,
    nowMs,
    playerControlsEnabled,
    possessionState?.teamId,
    selectBestTeamOneDefender,
    setActivePlayerId,
  ]);

  const setTouchMovementVector = useCallback(
    (nextVector) => {
      if (!touchMovementVectorRef) {
        return;
      }

      touchMovementVectorRef.current = {
        x: Number.isFinite(nextVector?.x) ? nextVector.x : 0,
        z: Number.isFinite(nextVector?.z) ? nextVector.z : 0,
      };
    },
    [touchMovementVectorRef]
  );

  const clearAllInputs = useCallback(() => {
    clearAllMovementInputs();
    setIsSprintHeld(false);
  }, [clearAllMovementInputs, setIsSprintHeld]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const normalizedKey = typeof event.key === "string" ? event.key.toLowerCase() : "";

      if ((event.key === "r" || event.key === "R") && replayCanSkip) {
        event.preventDefault();
        handleSkipReplay();
        return;
      }

      if (event.code === "Space" && halftimeCanSkip) {
        event.preventDefault();
        skipHalftime();
        return;
      }

      const activeElement = typeof document !== "undefined" ? document.activeElement : null;
      const editableTarget = isEditableElement(activeElement);
      const cameraHotkeysEnabled =
        !editableTarget &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !cameraSelectionLocked;

      if (cameraHotkeysEnabled && !event.repeat && (normalizedKey === "q" || normalizedKey === "e")) {
        event.preventDefault();
        setCameraPovMode((currentMode) => {
          const currentIndex = cameraPovOptions.findIndex((option) => option.value === currentMode);
          const safeIndex = currentIndex >= 0 ? currentIndex : 0;
          const direction = normalizedKey === "e" ? 1 : -1;
          const nextIndex = (safeIndex + direction + cameraPovOptions.length) % cameraPovOptions.length;
          return cameraPovOptions[nextIndex].value;
        });
        return;
      }

      if (cameraHotkeysEnabled && !event.repeat && /^[1-8]$/.test(normalizedKey)) {
        const directIndex = Number.parseInt(normalizedKey, 10) - 1;
        if (directIndex >= 0 && directIndex < cameraPovOptions.length) {
          event.preventDefault();
          setCameraPovMode(cameraPovOptions[directIndex].value);
        }
        return;
      }

      if (event.key === PLAYER_SWITCH_CONFIG.KEY) {
        event.preventDefault();
        triggerPlayerSwitch();
        return;
      }

      if (editableTarget) {
        return;
      }

      if (!playerControlsEnabled) {
        return;
      }

      if (normalizedKey === PLAYER_PASS_CONFIG.KEY) {
        event.preventDefault();
        if (event.repeat) {
          return;
        }
        triggerPass();
        return;
      }

      if (normalizedKey === PLAYER_LOB_CLEAR_CONFIG.KEY) {
        event.preventDefault();
        if (event.repeat) {
          return;
        }
        triggerLobClear();
        return;
      }

      if (normalizedKey === PLAYER_TACKLE_CONFIG.KEY) {
        event.preventDefault();
        if (event.repeat) {
          return;
        }
        triggerTackle();
        return;
      }

      if (normalizedKey === PLAYER_SPRINT_KEY) {
        event.preventDefault();
        setIsSprintHeld(true);
        return;
      }

      if (!(event.key in playerInputRef.current)) {
        return;
      }

      event.preventDefault();
      playerInputRef.current[event.key] = true;
    };

    const handleKeyUp = (event) => {
      const normalizedKey = typeof event.key === "string" ? event.key.toLowerCase() : "";
      if (normalizedKey === PLAYER_SPRINT_KEY) {
        setIsSprintHeld(false);
        return;
      }

      if (!(event.key in playerInputRef.current)) {
        return;
      }

      playerInputRef.current[event.key] = false;
    };

    const handleWindowBlur = () => {
      clearAllInputs();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearAllInputs();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    cameraPovOptions,
    cameraSelectionLocked,
    cameraTelemetryRef,
    clearAllInputs,
    halftimeCanSkip,
    handleSkipReplay,
    isEditableElement,
    playerControlsEnabled,
    possessionState?.teamId,
    replayCanSkip,
    setCameraPovMode,
    setIsSprintHeld,
    skipHalftime,
    triggerLobClear,
    triggerPass,
    triggerPlayerSwitch,
    triggerTackle,
  ]);

  useEffect(() => {
    if (!playerControlsEnabled) {
      clearAllMovementInputs();
      setIsSprintHeld(false);
      setShotMeterState(createShotMeterState());
      return undefined;
    }

    const timer = setInterval(() => {
      movePlayer(1 / 60);
    }, 16);

    return () => clearInterval(timer);
  }, [clearAllMovementInputs, movePlayer, playerControlsEnabled, setIsSprintHeld, setShotMeterState]);

  useEffect(() => {
    if (!mobileControlBridgeRef) {
      return undefined;
    }

    const bridge = {
      clearAllInputs,
      clearMovement: clearAllMovementInputs,
      pressClear: triggerLobClear,
      pressPass: triggerPass,
      pressSwitch: triggerPlayerSwitch,
      pressTackle: triggerTackle,
      setMovementVector: setTouchMovementVector,
      setSprintHeld: (nextValue) => setIsSprintHeld(Boolean(nextValue)),
    };

    mobileControlBridgeRef.current = bridge;

    return () => {
      if (mobileControlBridgeRef.current === bridge) {
        mobileControlBridgeRef.current = null;
      }
    };
  }, [
    clearAllInputs,
    clearAllMovementInputs,
    mobileControlBridgeRef,
    setTouchMovementVector,
    setIsSprintHeld,
    triggerLobClear,
    triggerPass,
    triggerPlayerSwitch,
    triggerTackle,
  ]);

  return {
    clearPlayerInput: clearAllMovementInputs,
    clearTouchMovementVector,
    clearAllInputs,
    mapMovementKeyToForce,
    resetActionCooldowns,
    triggerLobClear,
    triggerPass,
    triggerPlayerSwitch,
    triggerTackle,
  };
}
