import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const ACTION_FLASH_MS = 180;
const EMPTY_VECTOR = Object.freeze({ x: 0, z: 0 });
const INITIAL_ACTION_STATES = Object.freeze({
  clear: "idle",
  pass: "idle",
  shoot: "idle",
  sprint: "idle",
  switch: "idle",
  tackle: "idle",
});

function sanitizeVector(vector = null) {
  return {
    x: Number.isFinite(vector?.x) ? vector.x : 0,
    z: Number.isFinite(vector?.z) ? vector.z : 0,
  };
}

function hasIdleActionStates(actionStates) {
  return Object.values(actionStates).every((state) => state === "idle");
}

function isZeroVector(vector) {
  return vector.x === 0 && vector.z === 0;
}

export default function useMobileControls({
  enabled,
  isMobileInteractionMode,
  optionsExpanded,
  playerControlBridgeRef,
  shotControlBridgeRef,
  vibrationEnabled,
}) {
  const actionTimeoutsRef = useRef({});
  const [mobileInputState, setMobileInputState] = useState({
    actionStates: INITIAL_ACTION_STATES,
    activePointerCount: 0,
    rawJoystickVector: EMPTY_VECTOR,
    resolvedMovementVector: EMPTY_VECTOR,
  });

  const flashActionState = useCallback((actionId, semantic) => {
    setMobileInputState((current) => ({
      ...current,
      actionStates: {
        ...current.actionStates,
        [actionId]: semantic,
      },
    }));

    if (actionTimeoutsRef.current[actionId]) {
      clearTimeout(actionTimeoutsRef.current[actionId]);
    }

    if (semantic === "holdStart") {
      return;
    }

    actionTimeoutsRef.current[actionId] = setTimeout(() => {
      setMobileInputState((current) => ({
        ...current,
        actionStates: {
          ...current.actionStates,
          [actionId]: "idle",
        },
      }));
      actionTimeoutsRef.current[actionId] = null;
    }, ACTION_FLASH_MS);
  }, []);

  const vibrate = useCallback(
    (pattern) => {
      if (
        !vibrationEnabled ||
        typeof navigator === "undefined" ||
        typeof navigator.vibrate !== "function"
      ) {
        return;
      }

      navigator.vibrate(pattern);
    },
    [vibrationEnabled]
  );

  const setMovementVector = useCallback(
    (nextVector) => {
      const safeVector = sanitizeVector(nextVector);
      playerControlBridgeRef.current?.setMovementVector?.(safeVector);
      setMobileInputState((current) => {
        if (
          current.rawJoystickVector.x === safeVector.x &&
          current.rawJoystickVector.z === safeVector.z &&
          current.resolvedMovementVector.x === safeVector.x &&
          current.resolvedMovementVector.z === safeVector.z
        ) {
          return current;
        }

        return {
          ...current,
          rawJoystickVector: safeVector,
          resolvedMovementVector: safeVector,
        };
      });
    },
    [playerControlBridgeRef]
  );

  const setActivePointerCount = useCallback((nextCount) => {
    const safeCount = Number.isFinite(nextCount) ? Math.max(0, nextCount) : 0;
    setMobileInputState((current) =>
      current.activePointerCount === safeCount
        ? current
        : {
            ...current,
            activePointerCount: safeCount,
          }
    );
  }, []);

  const setSprintHeld = useCallback(
    (nextValue) => {
      playerControlBridgeRef.current?.setSprintHeld?.(nextValue);
      flashActionState("sprint", nextValue ? "holdStart" : "release");
    },
    [flashActionState, playerControlBridgeRef]
  );

  const tapPass = useCallback(() => {
    playerControlBridgeRef.current?.pressPass?.();
    flashActionState("pass", "tap");
    vibrate(12);
  }, [flashActionState, playerControlBridgeRef, vibrate]);

  const tapClear = useCallback(() => {
    playerControlBridgeRef.current?.pressClear?.();
    flashActionState("clear", "tap");
    vibrate(12);
  }, [flashActionState, playerControlBridgeRef, vibrate]);

  const tapTackle = useCallback(() => {
    playerControlBridgeRef.current?.pressTackle?.();
    flashActionState("tackle", "tap");
    vibrate(12);
  }, [flashActionState, playerControlBridgeRef, vibrate]);

  const tapSwitch = useCallback(() => {
    playerControlBridgeRef.current?.pressSwitch?.();
    flashActionState("switch", "tap");
    vibrate(10);
  }, [flashActionState, playerControlBridgeRef, vibrate]);

  const startShoot = useCallback(() => {
    shotControlBridgeRef.current?.start?.();
    flashActionState("shoot", "holdStart");
    vibrate(10);
  }, [flashActionState, shotControlBridgeRef, vibrate]);

  const releaseShoot = useCallback(() => {
    shotControlBridgeRef.current?.release?.();
    flashActionState("shoot", "release");
  }, [flashActionState, shotControlBridgeRef]);

  const cancelShoot = useCallback(() => {
    shotControlBridgeRef.current?.cancel?.();
    flashActionState("shoot", "cancel");
  }, [flashActionState, shotControlBridgeRef]);

  const clearAllInputs = useCallback(() => {
    playerControlBridgeRef.current?.clearAllInputs?.();
    shotControlBridgeRef.current?.cancel?.();

    Object.values(actionTimeoutsRef.current).forEach((timeoutId) => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    });
    actionTimeoutsRef.current = {};

    setMobileInputState((current) => {
      if (
        current.activePointerCount === 0 &&
        isZeroVector(current.rawJoystickVector) &&
        isZeroVector(current.resolvedMovementVector) &&
        hasIdleActionStates(current.actionStates)
      ) {
        return current;
      }

      return {
        actionStates: INITIAL_ACTION_STATES,
        activePointerCount: 0,
        rawJoystickVector: EMPTY_VECTOR,
        resolvedMovementVector: EMPTY_VECTOR,
      };
    });
  }, [playerControlBridgeRef, shotControlBridgeRef]);

  useEffect(() => {
    if (enabled) {
      return;
    }

    clearAllInputs();
  }, [clearAllInputs, enabled]);

  useEffect(() => {
    if (!isMobileInteractionMode || !optionsExpanded) {
      return;
    }

    clearAllInputs();
  }, [clearAllInputs, isMobileInteractionMode, optionsExpanded]);

  useEffect(() => {
    const handleWindowBlur = () => {
      clearAllInputs();
    };
    const handleResize = () => {
      clearAllInputs();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearAllInputs();
      }
    };

    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [clearAllInputs]);

  useEffect(
    () => () => {
      Object.values(actionTimeoutsRef.current).forEach((timeoutId) => {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
      });
    },
    []
  );

  return useMemo(
    () => ({
      cancelShoot,
      clearAllInputs,
      mobileInputState,
      releaseShoot,
      setActivePointerCount,
      setMovementVector,
      setSprintHeld,
      startShoot,
      tapClear,
      tapPass,
      tapSwitch,
      tapTackle,
    }),
    [
      cancelShoot,
      clearAllInputs,
      mobileInputState,
      releaseShoot,
      setActivePointerCount,
      setMovementVector,
      setSprintHeld,
      startShoot,
      tapClear,
      tapPass,
      tapSwitch,
      tapTackle,
    ]
  );
}
