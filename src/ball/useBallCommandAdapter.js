import { useCallback, useEffect } from "react";
import * as THREE from "three";
import { BALL_CONFIG, PLAYER_TACKLE_CONFIG, SHOT_METER_CONFIG } from "../config/gameConfig";
import {
  actorBallAnchor,
  BALL_MODES,
  BALL_OWNERSHIP_CONFIG,
  distance2D,
  dot2D,
  facingVector,
  getNowMs,
  isShootKey,
  normalize2D,
  quantizeChargeRatio,
  worldForceFromArrowKey,
} from "./useBallPhysicsRuntime";

export default function useBallCommandAdapter({
  api,
  ballActionCommand,
  ballRuleBridge,
  controlledPlayerId = null,
  controlledTeamId = "teamOne",
  controlsEnabled,
  mapMovementKeyToForce,
  onBallActionResolved,
  playerControlsEnabled = false,
  playersById,
  replayActive = false,
  runtime,
  scale,
  shotControlBridgeRef = null,
  shotPowerMultiplier = 1,
  speedMultiplier = 1,
  tackleCommand,
}) {
  const { emitShotChargeState, emitShotEvent, emitTackleResolution, shotChargeIdleState } =
    ballRuleBridge;
  const {
    alignBallToActor,
    attachPossession,
    cancelShotCharge,
    releaseBall,
    releaseLooseBall,
    resetShotCharge,
    resolveLegalActor,
  } = runtime.actions;
  const {
    appliedBallActionIdRef,
    appliedTackleCommandIdRef,
    ballModeRef,
    directionRef,
    lastTouchRef,
    pendingAutoTapRef,
    possessionRef,
    shotChargeCooldownUntilRef,
    shotChargeRatioRef,
    shotChargeStartAtRef,
    shotChargingRef,
    spaceHeldRef,
    tackleCooldownUntilRef,
  } = runtime.refs;

  const startShotCharge = useCallback(() => {
    if (!playerControlsEnabled || !controlledPlayerId) {
      return false;
    }

    const now = getNowMs();
    if (now < shotChargeCooldownUntilRef.current) {
      return false;
    }

    spaceHeldRef.current = true;
    pendingAutoTapRef.current = null;
    lastTouchRef.current = controlledTeamId
      ? {
          teamId: controlledTeamId,
          playerId: controlledPlayerId,
        }
      : lastTouchRef.current;

    const currentPossession = possessionRef.current;
    if (
      currentPossession?.teamId === controlledTeamId &&
      currentPossession?.playerId === controlledPlayerId
    ) {
      shotChargingRef.current = true;
      shotChargeStartAtRef.current = now;
      shotChargeRatioRef.current = 0;
      emitShotChargeState({
        isCharging: true,
        chargeRatio: 0,
        isPerfect: false,
        canShoot: true,
      });
      return true;
    }

    pendingAutoTapRef.current = {
      expiresAt: now + BALL_OWNERSHIP_CONFIG.PRE_POSSESSION_AUTO_TAP_WINDOW_MS,
    };
    return true;
  }, [
    controlledPlayerId,
    controlledTeamId,
    emitShotChargeState,
    lastTouchRef,
    pendingAutoTapRef,
    playerControlsEnabled,
    possessionRef,
    shotChargeCooldownUntilRef,
    shotChargeRatioRef,
    shotChargeStartAtRef,
    shotChargingRef,
    spaceHeldRef,
  ]);

  const releaseShotCharge = useCallback(
    ({ canceled = false } = {}) => {
      if (!playerControlsEnabled || !controlledPlayerId) {
        return false;
      }

      spaceHeldRef.current = false;
      pendingAutoTapRef.current = null;

      if (canceled) {
        cancelShotCharge();
        return false;
      }

      if (!shotChargingRef.current) {
        return false;
      }

      shotChargingRef.current = false;
      const chargeDurationMs = Math.max(0, getNowMs() - shotChargeStartAtRef.current);
      const uiChargeRatio = quantizeChargeRatio(chargeDurationMs / SHOT_METER_CONFIG.MAX_CHARGE_MS);
      const effectiveChargeRatio = Math.max(uiChargeRatio, SHOT_METER_CONFIG.MIN_CHARGE_RATIO);
      const isPerfect =
        uiChargeRatio >= SHOT_METER_CONFIG.PERFECT_WINDOW_START &&
        uiChargeRatio <= SHOT_METER_CONFIG.PERFECT_WINDOW_END;
      const actor = playersById[controlledPlayerId];

      if (!actor || possessionRef.current?.playerId !== controlledPlayerId) {
        emitShotChargeState(shotChargeIdleState);
        return false;
      }

      const baseLaunchSpeed = THREE.MathUtils.lerp(
        SHOT_METER_CONFIG.MIN_LAUNCH_SPEED,
        SHOT_METER_CONFIG.MAX_LAUNCH_SPEED,
        effectiveChargeRatio
      );
      const launchSpeed = Math.min(
        baseLaunchSpeed * shotPowerMultiplier * (isPerfect ? 1.1 : 1),
        SHOT_METER_CONFIG.MAX_LAUNCH_SPEED * shotPowerMultiplier
      );
      const launchUpwardSpeed = THREE.MathUtils.lerp(
        SHOT_METER_CONFIG.MIN_UPWARD_SPEED,
        SHOT_METER_CONFIG.MAX_UPWARD_SPEED,
        effectiveChargeRatio
      );

      shotChargeCooldownUntilRef.current = getNowMs() + SHOT_METER_CONFIG.RECHARGE_COOLDOWN_MS;
      releaseBall({
        actor,
        type: "shot",
        power: launchSpeed / SHOT_METER_CONFIG.MAX_LAUNCH_SPEED,
        triggerKickRelease: {
          chargeRatio: effectiveChargeRatio,
          isPerfect,
          launchSpeed,
          upwardSpeed: launchUpwardSpeed,
          releasedAtMs: getNowMs(),
        },
      });
      emitShotChargeState(shotChargeIdleState);
      return true;
    },
    [
      cancelShotCharge,
      controlledPlayerId,
      emitShotChargeState,
      pendingAutoTapRef,
      playerControlsEnabled,
      playersById,
      possessionRef,
      releaseBall,
      shotChargeCooldownUntilRef,
      shotChargeIdleState,
      shotChargeStartAtRef,
      shotChargingRef,
      shotPowerMultiplier,
      spaceHeldRef,
    ]
  );

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!playerControlsEnabled || !controlledPlayerId || !isShootKey(event.key)) {
        return;
      }

      if (event.repeat) {
        return;
      }

      event.preventDefault();
      startShotCharge();
    };

    const handleKeyUp = (event) => {
      if (!playerControlsEnabled || !controlledPlayerId || !isShootKey(event.key)) {
        return;
      }

      event.preventDefault();
      releaseShotCharge();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [controlledPlayerId, playerControlsEnabled, releaseShotCharge, startShotCharge]);

  useEffect(() => {
    if (!shotControlBridgeRef) {
      return undefined;
    }

    const bridge = {
      cancel: () => releaseShotCharge({ canceled: true }),
      release: () => releaseShotCharge(),
      start: () => startShotCharge(),
    };

    shotControlBridgeRef.current = bridge;

    return () => {
      if (shotControlBridgeRef.current === bridge) {
        shotControlBridgeRef.current = null;
      }
    };
  }, [releaseShotCharge, shotControlBridgeRef, startShotCharge]);

  useEffect(() => {
    const handleWindowBlur = () => {
      cancelShotCharge();
      directionRef.current = [0, 0, 0];
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "hidden") {
        return;
      }

      cancelShotCharge();
      directionRef.current = [0, 0, 0];
    };

    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [cancelShotCharge, directionRef]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!controlsEnabled) {
        return;
      }

      const directionalForce = BALL_CONFIG.FORCE * speedMultiplier;
      const normalizedKey = typeof event.key === "string" ? event.key.toLowerCase() : "";

      if (isShootKey(normalizedKey)) {
        event.preventDefault();
        lastTouchRef.current = controlledTeamId
          ? {
              teamId: controlledTeamId,
              playerId: controlledPlayerId,
            }
          : lastTouchRef.current;
        api.applyImpulse([0, BALL_CONFIG.JUMP_IMPULSE * shotPowerMultiplier, 0], [0, 0, 0]);
        emitShotEvent({
          type: "ball_pop",
          teamId: controlledTeamId,
          releasedAtMs: getNowMs(),
        });
        return;
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        const mappedForce =
          typeof mapMovementKeyToForce === "function"
            ? mapMovementKeyToForce(event.key, directionalForce)
            : null;

        if (Array.isArray(mappedForce) && mappedForce.length >= 3) {
          const nextX = Number.isFinite(mappedForce[0]) ? mappedForce[0] : 0;
          const nextZ = Number.isFinite(mappedForce[2]) ? mappedForce[2] : 0;
          directionRef.current = [nextX, 0, nextZ];
          return;
        }

        directionRef.current = worldForceFromArrowKey(event.key, directionalForce);
      }
    };

    const handleKeyUp = (event) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        directionRef.current = [0, 0, 0];
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [
    api,
    controlledPlayerId,
    controlledTeamId,
    controlsEnabled,
    directionRef,
    emitShotEvent,
    lastTouchRef,
    mapMovementKeyToForce,
    shotPowerMultiplier,
    speedMultiplier,
  ]);

  useEffect(() => {
    if (!tackleCommand?.id) {
      return;
    }

    if (appliedTackleCommandIdRef.current === tackleCommand.id) {
      return;
    }

    appliedTackleCommandIdRef.current = tackleCommand.id;
    const now = getNowMs();
    const actor = playersById[tackleCommand.actorId];
    const actorPosition = actor?.position || actor?.spawnPosition || [0, 0, 0];
    const actorRotation = actor?.rotation || actor?.spawnRotation || [0, 0, 0];
    const currentPossession = possessionRef.current;

    if (
      !playerControlsEnabled ||
      replayActive ||
      !actor ||
      actor.teamId !== tackleCommand.teamId ||
      tackleCommand.teamId !== controlledTeamId ||
      tackleCommand.actorId !== controlledPlayerId
    ) {
      emitTackleResolution(tackleCommand, false);
      return;
    }

    if (now < tackleCooldownUntilRef.current) {
      emitTackleResolution(tackleCommand, false);
      return;
    }

    tackleCooldownUntilRef.current = now + PLAYER_TACKLE_CONFIG.COOLDOWN_MS;

    if (
      ballModeRef.current !== BALL_MODES.ATTACHED ||
      !currentPossession?.playerId ||
      !currentPossession?.teamId ||
      currentPossession.teamId === tackleCommand.teamId ||
      (tackleCommand.carrierId && currentPossession.playerId !== tackleCommand.carrierId)
    ) {
      emitTackleResolution(tackleCommand, false);
      return;
    }

    const carrier = playersById[currentPossession.playerId];
    if (!carrier) {
      emitTackleResolution(tackleCommand, false);
      return;
    }

    const carrierPosition = carrier.position || carrier.spawnPosition || [0, 0, 0];
    const carrierVector = normalize2D([
      carrierPosition[0] - actorPosition[0],
      carrierPosition[2] - actorPosition[2],
    ]);
    const [facingX, facingZ] = facingVector(actorRotation);
    const resolvedDirection =
      carrierVector[0] === 0 && carrierVector[1] === 0 ? [facingX, facingZ] : carrierVector;
    const facingDot = dot2D([facingX, facingZ], resolvedDirection);
    const inRange = distance2D(actorPosition, carrierPosition) <= PLAYER_TACKLE_CONFIG.RANGE;

    if (!inRange || facingDot < PLAYER_TACKLE_CONFIG.FACING_DOT_MIN) {
      emitTackleResolution(tackleCommand, false);
      return;
    }

    resetShotCharge();
    releaseLooseBall(
      actorBallAnchor(carrier, scale),
      [
        resolvedDirection[0] * PLAYER_TACKLE_CONFIG.IMPULSE_FORWARD,
        PLAYER_TACKLE_CONFIG.IMPULSE_UPWARD,
        resolvedDirection[1] * PLAYER_TACKLE_CONFIG.IMPULSE_FORWARD,
      ],
      {
        teamId: tackleCommand.teamId,
        playerId: actor.playerId,
      }
    );
    emitTackleResolution(tackleCommand, true);
  }, [
    appliedTackleCommandIdRef,
    ballModeRef,
    controlledPlayerId,
    controlledTeamId,
    emitTackleResolution,
    playerControlsEnabled,
    playersById,
    possessionRef,
    releaseLooseBall,
    replayActive,
    resetShotCharge,
    scale,
    tackleCommand,
    tackleCooldownUntilRef,
  ]);

  useEffect(() => {
    if (!ballActionCommand?.id) {
      return;
    }

    if (appliedBallActionIdRef.current === ballActionCommand.id) {
      return;
    }

    appliedBallActionIdRef.current = ballActionCommand.id;
    const resolution = resolveLegalActor(ballActionCommand);
    if (!resolution.accepted || !resolution.actor) {
      onBallActionResolved?.({
        id: ballActionCommand.id,
        accepted: false,
        actorId: ballActionCommand.actorId,
        teamId: ballActionCommand.teamId,
        type: ballActionCommand.type,
        targetPlayerId: ballActionCommand.targetPlayerId || null,
      });
      return;
    }

    const actor = resolution.actor;
    const targetPlayer =
      ballActionCommand.targetPlayerId && playersById[ballActionCommand.targetPlayerId]
        ? playersById[ballActionCommand.targetPlayerId]
        : null;

    if (ballModeRef.current !== BALL_MODES.ATTACHED) {
      attachPossession(actor);
      alignBallToActor(actor);
    }

    releaseBall({
      actor,
      type: ballActionCommand.type,
      targetPosition: ballActionCommand.targetPosition,
      targetPlayer,
      power: ballActionCommand.power,
      triggerShotEvent: ballActionCommand.type !== "pass",
      treatAsSave: resolution.treatAsSave,
    });

    onBallActionResolved?.({
      id: ballActionCommand.id,
      accepted: true,
      actorId: ballActionCommand.actorId,
      teamId: ballActionCommand.teamId,
      type: ballActionCommand.type,
      targetPlayerId: ballActionCommand.targetPlayerId || null,
    });
  }, [
    alignBallToActor,
    appliedBallActionIdRef,
    attachPossession,
    ballActionCommand,
    ballModeRef,
    onBallActionResolved,
    playersById,
    releaseBall,
    resolveLegalActor,
  ]);
}
