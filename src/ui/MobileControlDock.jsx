import React, { useEffect, useMemo, useRef, useState } from "react";
import { TEAM_IDS } from "../config/gameConfig";

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function controlScaleForSize(size) {
  switch (size) {
    case "small":
      return 0.9;
    case "large":
      return 1.18;
    default:
      return 1;
  }
}

function opacityForSetting(opacity) {
  switch (opacity) {
    case "low":
      return 0.62;
    case "high":
      return 0.92;
    default:
      return 0.78;
  }
}

export default function MobileControlDock({
  activeProfile,
  controlsEnabled,
  disabled = false,
  mobileControls,
  mobileControlSettings,
  possessionState,
  replayState,
  shotMeterState,
}) {
  const joystickSurfaceRef = useRef(null);
  const joystickPointerIdRef = useRef(null);
  const secondaryPointerIdRef = useRef(null);
  const secondaryHoldTriggeredRef = useRef(false);
  const secondaryHoldTimeoutRef = useRef(null);
  const shootPointerIdRef = useRef(null);
  const sprintPointerIdRef = useRef(null);
  const pointerRegistryRef = useRef(new Set());
  const [joystickUiState, setJoystickUiState] = useState({
    engaged: false,
    knobX: 0,
    knobY: 0,
    originX: null,
    originY: null,
  });
  const playerHasPossession =
    possessionState?.teamId === TEAM_IDS.TEAM_ONE && possessionState?.playerId === activeProfile.playerId;
  const {
    cancelShoot,
    releaseShoot,
    setActivePointerCount,
    setMovementVector,
    setSprintHeld,
    startShoot,
    tapClear,
    tapPass,
    tapSwitch,
    tapTackle,
  } = mobileControls;
  const scale = controlScaleForSize(mobileControlSettings.controlSize);
  const dockStyle = useMemo(
    () => ({
      "--mobile-control-alpha": opacityForSetting(mobileControlSettings.controlOpacity),
      "--mobile-control-scale": scale,
    }),
    [mobileControlSettings.controlOpacity, scale]
  );

  const syncPointerCount = () => {
    setActivePointerCount(pointerRegistryRef.current.size);
  };

  const addPointer = (pointerId) => {
    pointerRegistryRef.current.add(pointerId);
    syncPointerCount();
  };

  const removePointer = (pointerId) => {
    pointerRegistryRef.current.delete(pointerId);
    syncPointerCount();
  };

  const updateJoystickVector = (clientX, clientY) => {
    const surface = joystickSurfaceRef.current;
    if (!surface) {
      return;
    }

    const rect = surface.getBoundingClientRect();
    const maxRadius = Math.min(rect.width, rect.height) * 0.24 * scale;
    const defaultOrigin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const origin =
      mobileControlSettings.joystickMode === "floating" && joystickUiState.originX !== null
        ? {
            x: joystickUiState.originX,
            y: joystickUiState.originY,
          }
        : defaultOrigin;
    const deltaX = clientX - origin.x;
    const deltaY = clientY - origin.y;
    const distance = Math.hypot(deltaX, deltaY);
    const limitedDistance = Math.min(distance, maxRadius);
    const ratio = distance > 0.0001 ? limitedDistance / distance : 0;
    const clampedX = deltaX * ratio;
    const clampedY = deltaY * ratio;
    const vector = {
      x: clamp(clampedX / maxRadius, -1, 1),
      z: clamp(clampedY / maxRadius, -1, 1),
    };

    setMovementVector(vector);
    setJoystickUiState((current) => ({
      ...current,
      engaged: true,
      knobX: clampedX,
      knobY: clampedY,
    }));
  };

  const resetJoystick = () => {
    joystickPointerIdRef.current = null;
    setMovementVector({ x: 0, z: 0 });
    setJoystickUiState({
      engaged: false,
      knobX: 0,
      knobY: 0,
      originX: null,
      originY: null,
    });
  };

  const handleJoystickPointerDown = (event) => {
    if (!controlsEnabled || disabled) {
      return;
    }

    event.preventDefault();
    joystickPointerIdRef.current = event.pointerId;
    addPointer(event.pointerId);
    event.currentTarget.setPointerCapture?.(event.pointerId);

    if (mobileControlSettings.joystickMode === "floating") {
      setJoystickUiState((current) => ({
        ...current,
        originX: event.clientX,
        originY: event.clientY,
      }));
    }

    updateJoystickVector(event.clientX, event.clientY);
  };

  const handleJoystickPointerMove = (event) => {
    if (joystickPointerIdRef.current !== event.pointerId || disabled) {
      return;
    }

    event.preventDefault();
    updateJoystickVector(event.clientX, event.clientY);
  };

  const handleJoystickPointerEnd = (event) => {
    if (joystickPointerIdRef.current !== event.pointerId) {
      return;
    }

    event.preventDefault();
    removePointer(event.pointerId);
    resetJoystick();
  };

  const handleTapAction = (event, callback) => {
    if (!controlsEnabled || disabled) {
      return;
    }

    event.preventDefault();
    addPointer(event.pointerId);
    callback();
    removePointer(event.pointerId);
  };

  const clearSecondaryHoldTimeout = () => {
    if (secondaryHoldTimeoutRef.current) {
      clearTimeout(secondaryHoldTimeoutRef.current);
      secondaryHoldTimeoutRef.current = null;
    }
  };

  const handleSecondaryPointerDown = (event) => {
    if (!controlsEnabled || disabled || replayState.isPlaying || !playerHasPossession) {
      return;
    }

    event.preventDefault();
    secondaryPointerIdRef.current = event.pointerId;
    secondaryHoldTriggeredRef.current = false;
    addPointer(event.pointerId);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    clearSecondaryHoldTimeout();
    secondaryHoldTimeoutRef.current = setTimeout(() => {
      secondaryHoldTriggeredRef.current = true;
      tapClear();
      secondaryHoldTimeoutRef.current = null;
    }, 280);
  };

  const handleSecondaryPointerEnd = (event, canceled = false) => {
    if (secondaryPointerIdRef.current !== event.pointerId) {
      return;
    }

    event.preventDefault();
    removePointer(event.pointerId);
    clearSecondaryHoldTimeout();
    const shouldPass = !canceled && !secondaryHoldTriggeredRef.current;
    secondaryPointerIdRef.current = null;
    secondaryHoldTriggeredRef.current = false;

    if (shouldPass) {
      tapPass();
    }
  };

  const handleShootPointerDown = (event) => {
    if (!controlsEnabled || disabled || !playerHasPossession) {
      handleTapAction(event, tapTackle);
      return;
    }

    event.preventDefault();
    shootPointerIdRef.current = event.pointerId;
    addPointer(event.pointerId);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    startShoot();
  };

  const handleShootPointerEnd = (event, canceled = false) => {
    if (shootPointerIdRef.current !== event.pointerId) {
      return;
    }

    event.preventDefault();
    removePointer(event.pointerId);
    shootPointerIdRef.current = null;
    if (canceled) {
      cancelShoot();
      return;
    }

    releaseShoot();
  };

  const handleSprintPointerDown = (event) => {
    if (!controlsEnabled || disabled) {
      return;
    }

    event.preventDefault();
    sprintPointerIdRef.current = event.pointerId;
    addPointer(event.pointerId);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setSprintHeld(true);
  };

  const handleSprintPointerEnd = (event) => {
    if (sprintPointerIdRef.current !== event.pointerId) {
      return;
    }

    event.preventDefault();
    removePointer(event.pointerId);
    sprintPointerIdRef.current = null;
    setSprintHeld(false);
  };

  useEffect(() => {
    if (!controlsEnabled || !disabled) {
      return;
    }

    pointerRegistryRef.current.clear();
    setActivePointerCount(0);
    resetJoystick();
    cancelShoot();
    setSprintHeld(false);
  }, [cancelShoot, controlsEnabled, disabled, setActivePointerCount, setSprintHeld]);

  useEffect(
    () => () => {
      clearSecondaryHoldTimeout();
    },
    []
  );

  return (
    <div
      className={`mobile-control-dock${mobileControlSettings.leftHandedMode ? " is-left-handed" : ""}${
        disabled ? " is-disabled" : ""
      }`}
      data-testid="mobile-control-dock"
      style={dockStyle}
    >
      <div
        className="mobile-joystick"
        data-testid="mobile-joystick"
        onPointerCancel={handleJoystickPointerEnd}
        onPointerDown={handleJoystickPointerDown}
        onPointerMove={handleJoystickPointerMove}
        onPointerUp={handleJoystickPointerEnd}
        ref={joystickSurfaceRef}
      >
        <span className="mobile-joystick-ring" aria-hidden="true" />
        <span
          className="mobile-joystick-knob"
          aria-hidden="true"
          style={{
            transform: `translate(${joystickUiState.knobX}px, ${joystickUiState.knobY}px)`,
          }}
        />
        {mobileControlSettings.showLabels && <small>Move</small>}
      </div>

      <div className="mobile-action-cluster" data-testid="mobile-action-cluster">
        <button
          className={`mobile-action-button is-primary${
            shotMeterState.isCharging ? " is-charging" : ""
          }`}
          data-testid="mobile-primary-action"
          onPointerCancel={(event) => handleShootPointerEnd(event, true)}
          onPointerDown={handleShootPointerDown}
          onPointerUp={(event) => handleShootPointerEnd(event, false)}
          type="button"
        >
          <strong>{playerHasPossession ? "Shoot" : "Tackle"}</strong>
          {mobileControlSettings.showLabels && (
            <span>{playerHasPossession ? "Hold then release" : "Win the ball"}</span>
          )}
        </button>

        <button
          className="mobile-action-button is-secondary"
          data-testid="mobile-secondary-action"
          disabled={!playerHasPossession || replayState.isPlaying}
          onPointerCancel={(event) => handleSecondaryPointerEnd(event, true)}
          onPointerDown={handleSecondaryPointerDown}
          onPointerUp={(event) => handleSecondaryPointerEnd(event, false)}
          type="button"
        >
          <strong>Pass / Clear</strong>
          {mobileControlSettings.showLabels && (
            <span>{playerHasPossession ? "Tap pass. Hold clear." : "Needs possession"}</span>
          )}
        </button>

        <button
          className="mobile-action-button is-utility"
          data-testid="mobile-sprint-action"
          onPointerCancel={handleSprintPointerEnd}
          onPointerDown={handleSprintPointerDown}
          onPointerUp={handleSprintPointerEnd}
          type="button"
        >
          <strong>Sprint</strong>
          {mobileControlSettings.showLabels && <span>Hold to burst</span>}
        </button>

        <button
          className="mobile-action-button is-switch"
          data-testid="mobile-switch-action"
          onPointerDown={(event) => handleTapAction(event, tapSwitch)}
          type="button"
        >
          <strong>Switch</strong>
          {mobileControlSettings.showLabels && <span>Defend faster</span>}
        </button>
      </div>
    </div>
  );
}
