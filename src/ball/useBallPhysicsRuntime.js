import { useCallback, useEffect, useMemo, useRef } from "react";
import { useSphere } from "@react-three/cannon";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BALL_BODY_NAME,
  BALL_CONFIG,
  FIELD_CONFIG,
  PLAYER_ROLES,
  SHOT_METER_CONFIG,
} from "../config/gameConfig";

export const BALL_MODES = {
  LOOSE: "loose",
  ATTACHED: "attached",
  RELEASED: "released",
};

export const BALL_OWNERSHIP_CONFIG = {
  CLAIM_RADIUS: 1.85,
  IMMEDIATE_CLAIM_RADIUS: 1.2,
  CLAIM_CONFIRM_MS: 90,
  CONTEST_RADIUS: 1.7,
  CONTEST_CONFIRM_MS: 110,
  HEIGHT_TOLERANCE: 2.4,
  FOLLOW_OFFSET: 1.2,
  FOLLOW_HEIGHT_MULTIPLIER: 1.02,
  RELEASE_CLAIM_LOCK_MS: 220,
  RELEASE_TO_LOOSE_MS: 320,
  REACQUIRE_COOLDOWN_MS: 280,
  PRE_POSSESSION_AUTO_TAP_WINDOW_MS: 200,
};

export const BALL_STALL_RECOVERY_CONFIG = {
  MAX_TRAVEL_DISTANCE: 0.2,
  MAX_SPEED: 0.35,
  HOLD_MS: 1200,
  IN_BOUNDS_PADDING: 2,
};

export const PLAYER_SHOOT_KEY = "d";

export const BALL_RELEASE_PROFILES = {
  loose: {
    maxSpeed: BALL_CONFIG.MAX_SPEED,
    horizontalDamping: 0.88,
    bounceDamping: 0.52,
    minBounceSpeed: 0.32,
  },
  pass: {
    maxSpeed: 18,
    horizontalDamping: 0.84,
    bounceDamping: 0.44,
    minBounceSpeed: 0.28,
  },
  shot: {
    maxSpeed: 52,
    horizontalDamping: 0.94,
    bounceDamping: 0.68,
    minBounceSpeed: 0.55,
  },
  lob_clear: {
    maxSpeed: 34,
    horizontalDamping: 0.9,
    bounceDamping: 0.62,
    minBounceSpeed: 0.46,
  },
  clear: {
    maxSpeed: 46,
    horizontalDamping: 0.92,
    bounceDamping: 0.64,
    minBounceSpeed: 0.52,
  },
};

export function quantizeChargeRatio(chargeRatio) {
  const clamped = THREE.MathUtils.clamp(chargeRatio, 0, 1);
  return Math.min(1, Math.floor(clamped * 100) / 100);
}

export function getNowMs() {
  if (typeof performance !== "undefined") {
    return performance.now();
  }

  return Date.now();
}

export function isShootKey(eventKey) {
  return typeof eventKey === "string" && eventKey.toLowerCase() === PLAYER_SHOOT_KEY;
}

export function releaseProfileForType(type) {
  return BALL_RELEASE_PROFILES[type] || BALL_RELEASE_PROFILES.loose;
}

export function worldForceFromArrowKey(key, magnitude) {
  switch (key) {
    case "ArrowUp":
      return [0, 0, -magnitude];
    case "ArrowDown":
      return [0, 0, magnitude];
    case "ArrowLeft":
      return [-magnitude, 0, 0];
    case "ArrowRight":
      return [magnitude, 0, 0];
    default:
      return [0, 0, 0];
  }
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function normalize2D(vector) {
  const magnitude = Math.hypot(vector[0], vector[1]);
  if (magnitude <= 0.0001) {
    return [0, 0];
  }

  return [vector[0] / magnitude, vector[1] / magnitude];
}

export function distance2D(a, b) {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

function isFiniteVector3(vector) {
  return (
    Array.isArray(vector) &&
    vector.length >= 3 &&
    Number.isFinite(vector[0]) &&
    Number.isFinite(vector[1]) &&
    Number.isFinite(vector[2])
  );
}

function clampRecoveryPosition(position, scale) {
  if (!isFiniteVector3(position)) {
    return [...BALL_CONFIG.SPAWN_POSITION];
  }

  const groundedY = Math.max(scale, 0.55) + 0.02;
  return [
    clamp(
      position[0],
      -FIELD_CONFIG.BOUNDARY.X_LIMIT + BALL_STALL_RECOVERY_CONFIG.IN_BOUNDS_PADDING,
      FIELD_CONFIG.BOUNDARY.X_LIMIT - BALL_STALL_RECOVERY_CONFIG.IN_BOUNDS_PADDING
    ),
    groundedY,
    clamp(
      position[2],
      -FIELD_CONFIG.BOUNDARY.Z_LIMIT + BALL_STALL_RECOVERY_CONFIG.IN_BOUNDS_PADDING,
      FIELD_CONFIG.BOUNDARY.Z_LIMIT - BALL_STALL_RECOVERY_CONFIG.IN_BOUNDS_PADDING
    ),
  ];
}

export function dot2D(left, right) {
  return left[0] * right[0] + left[1] * right[1];
}

export function facingVector(rotation) {
  const yaw = Number.isFinite(rotation?.[1]) ? rotation[1] : 0;
  return [Math.sin(yaw), Math.cos(yaw)];
}

export function actorBallAnchor(actor, scale) {
  const position = actor?.position || actor?.spawnPosition || [0, 0, 0];
  const rotation = actor?.rotation || actor?.spawnRotation || [0, 0, 0];
  const [facingX, facingZ] = facingVector(rotation);
  const offset =
    BALL_OWNERSHIP_CONFIG.FOLLOW_OFFSET +
    scale * 0.35 +
    (actor?.role === PLAYER_ROLES.GOALKEEPER ? 0.18 : 0);
  const height =
    position[1] + Math.max(0.55, scale * BALL_OWNERSHIP_CONFIG.FOLLOW_HEIGHT_MULTIPLIER);

  return [position[0] + facingX * offset, height, position[2] + facingZ * offset];
}

function candidateScore(actor, ballPosition) {
  const actorPosition = actor?.position || actor?.spawnPosition || [0, 0, 0];
  const toBall = [ballPosition[0] - actorPosition[0], ballPosition[2] - actorPosition[2]];
  const direction = normalize2D(toBall);
  const [facingX, facingZ] = facingVector(actor?.rotation || actor?.spawnRotation);
  const facingAlignment = direction[0] * facingX + direction[1] * facingZ;
  const keeperBonus = actor?.role === PLAYER_ROLES.GOALKEEPER ? 0.08 : 0;

  return Math.hypot(toBall[0], toBall[1]) - facingAlignment * 0.3 - keeperBonus;
}

export function buildClaimCandidates(players, ballPosition, ballY, scale) {
  return (Array.isArray(players) ? players : [])
    .filter((player) => player?.playerId && Array.isArray(player.position || player.spawnPosition))
    .map((player) => {
      const position = player.position || player.spawnPosition;
      const distance = Math.hypot(ballPosition[0] - position[0], ballPosition[2] - position[2]);
      const targetHeight =
        position[1] + Math.max(0.55, scale * BALL_OWNERSHIP_CONFIG.FOLLOW_HEIGHT_MULTIPLIER);
      const alignedByHeight =
        Math.abs(ballY - targetHeight) <= BALL_OWNERSHIP_CONFIG.HEIGHT_TOLERANCE;
      const radius =
        BALL_OWNERSHIP_CONFIG.CLAIM_RADIUS +
        scale * 0.35 +
        (player.role === PLAYER_ROLES.GOALKEEPER ? 0.35 : 0);

      return {
        ...player,
        position,
        distance,
        targetHeight,
        inRange: distance <= radius && alignedByHeight,
        score: candidateScore({ ...player, position }, ballPosition),
      };
    })
    .filter((candidate) => candidate.inRange)
    .sort((left, right) => left.score - right.score);
}

export function buildLaunchVector({
  actor,
  targetPosition,
  targetPlayer,
  type,
  power = 1,
  shotPowerMultiplier,
}) {
  const actorPosition = actor?.position || actor?.spawnPosition || [0, 0, 0];
  const actorRotation = actor?.rotation || actor?.spawnRotation || [0, 0, 0];
  const [facingX, facingZ] = facingVector(actorRotation);
  const desiredTarget = targetPlayer?.position || targetPosition || [
    actorPosition[0] + facingX * 18,
    0,
    actorPosition[2] + facingZ * 18,
  ];
  const direction = normalize2D([
    desiredTarget[0] - actorPosition[0],
    desiredTarget[2] - actorPosition[2],
  ]);
  const resolvedDirection =
    direction[0] === 0 && direction[1] === 0 ? [facingX, facingZ] : direction;

  if (type === "pass") {
    return [
      resolvedDirection[0] * BALL_CONFIG.FORCE * clamp(power, 0.7, 1.45),
      0.95,
      resolvedDirection[1] * BALL_CONFIG.FORCE * clamp(power, 0.7, 1.45),
    ];
  }

  if (type === "lob_clear") {
    const loft = clamp(power, 0.9, 1.3);
    return [resolvedDirection[0] * 26 * loft, 5.35 * loft, resolvedDirection[1] * 26 * loft];
  }

  if (type === "clear") {
    const launchPower = clamp(power, 1, 1.6);
    return [resolvedDirection[0] * 31 * launchPower, 6.2 * launchPower, resolvedDirection[1] * 31 * launchPower];
  }

  const speed = clamp(power, 0.85, 1.35) * shotPowerMultiplier;
  return [
    resolvedDirection[0] * SHOT_METER_CONFIG.MAX_LAUNCH_SPEED * speed,
    SHOT_METER_CONFIG.MIN_UPWARD_SPEED + 1.3 * speed,
    resolvedDirection[1] * SHOT_METER_CONFIG.MAX_LAUNCH_SPEED * speed,
  ];
}

export default function useBallPhysicsRuntime({
  activePowerZone,
  ballRuleBridge,
  controlledPlayerId = null,
  controlsEnabled,
  kickoffRef,
  onOutOfBounds,
  onPowerZoneEnter,
  playerControlsEnabled = false,
  players = [],
  replayActive = false,
  replayFrameBall = null,
  resetRef,
  scale,
  shotPowerMultiplier = 1,
  speedMultiplier = 1,
  controlAssistMultiplier = 1,
}) {
  const { emitBallSnapshot, emitKickRelease, emitPossessionChange, emitShotChargeState, emitShotEvent, shotChargeIdleState } =
    ballRuleBridge;
  const [ref, api] = useSphere(() => ({
    mass: BALL_CONFIG.MASS,
    name: BALL_BODY_NAME,
    userData: { bodyType: BALL_BODY_NAME },
    position: BALL_CONFIG.SPAWN_POSITION,
    args: [scale],
    restitution: BALL_CONFIG.RESTITUTION,
    friction: BALL_CONFIG.FRICTION,
    linearDamping: BALL_CONFIG.LINEAR_DAMPING,
    angularDamping: BALL_CONFIG.ANGULAR_DAMPING,
  }));

  const velocityRef = useRef([0, 0, 0]);
  const ballPositionRef = useRef([...BALL_CONFIG.SPAWN_POSITION]);
  const directionRef = useRef([0, 0, 0]);
  const possessionRef = useRef(null);
  const ballModeRef = useRef(BALL_MODES.LOOSE);
  const kickoffSetupRef = useRef(null);
  const claimCandidateRef = useRef(null);
  const contestCandidateRef = useRef(null);
  const possessionLockUntilRef = useRef(0);
  const releaseToLooseAtRef = useRef(0);
  const releaseProfileRef = useRef(BALL_RELEASE_PROFILES.loose);
  const previousVelocityRef = useRef([0, 0, 0]);
  const lastBounceAtMsRef = useRef(0);
  const spaceHeldRef = useRef(false);
  const pendingAutoTapRef = useRef(null);
  const shotChargeStartAtRef = useRef(0);
  const shotChargeRatioRef = useRef(0);
  const shotChargingRef = useRef(false);
  const shotChargeCooldownUntilRef = useRef(0);
  const outOfBoundsLockRef = useRef(false);
  const outOfBoundsTimerRef = useRef(null);
  const triggeredZoneIdRef = useRef(null);
  const lastSnapshotAtMsRef = useRef(0);
  const appliedBallActionIdRef = useRef(null);
  const appliedTackleCommandIdRef = useRef(null);
  const tackleCooldownUntilRef = useRef(0);
  const lastTouchRef = useRef(null);
  const stallAnchorPositionRef = useRef(null);
  const stalledSinceAtRef = useRef(0);

  const playersById = useMemo(
    () =>
      (Array.isArray(players) ? players : []).reduce((lookup, player) => {
        lookup[player.playerId] = player;
        return lookup;
      }, {}),
    [players]
  );

  const clearPossession = useCallback(() => {
    possessionRef.current = null;
    emitPossessionChange(null);
  }, [emitPossessionChange]);

  const clearStallWatch = useCallback(() => {
    stallAnchorPositionRef.current = null;
    stalledSinceAtRef.current = 0;
  }, []);

  const attachPossession = useCallback(
    (actor) => {
      if (!actor?.playerId || !actor.teamId) {
        return;
      }

      possessionRef.current = {
        teamId: actor.teamId,
        playerId: actor.playerId,
      };
      lastTouchRef.current = {
        teamId: actor.teamId,
        playerId: actor.playerId,
      };
      ballModeRef.current = BALL_MODES.ATTACHED;
      clearStallWatch();
      emitPossessionChange(possessionRef.current);
    },
    [clearStallWatch, emitPossessionChange]
  );

  const alignBallToActor = useCallback(
    (actor) => {
      const anchor = actorBallAnchor(actor, scale);
      api.position.set(anchor[0], anchor[1], anchor[2]);
      api.velocity.set(0, 0, 0);
      api.angularVelocity.set(0, 0, 0);
      ballPositionRef.current = anchor;
      velocityRef.current = [0, 0, 0];
      previousVelocityRef.current = [0, 0, 0];
      clearStallWatch();
    },
    [api, clearStallWatch, scale]
  );

  const placeStationaryBall = useCallback(
    (nextPosition) => {
      api.position.set(nextPosition[0], nextPosition[1], nextPosition[2]);
      api.velocity.set(0, 0, 0);
      api.angularVelocity.set(0, 0, 0);
      ballPositionRef.current = [...nextPosition];
      velocityRef.current = [0, 0, 0];
      previousVelocityRef.current = [0, 0, 0];
      clearStallWatch();
    },
    [api, clearStallWatch]
  );

  const releaseLooseBall = useCallback(
    (originPosition, nextVelocity, lastTouch = null) => {
      const now = getNowMs();
      ballModeRef.current = BALL_MODES.RELEASED;
      releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
      possessionLockUntilRef.current = now + BALL_OWNERSHIP_CONFIG.RELEASE_CLAIM_LOCK_MS;
      releaseToLooseAtRef.current = now + BALL_OWNERSHIP_CONFIG.RELEASE_TO_LOOSE_MS;
      claimCandidateRef.current = null;
      contestCandidateRef.current = null;
      api.position.set(originPosition[0], originPosition[1], originPosition[2]);
      api.velocity.set(nextVelocity[0], nextVelocity[1], nextVelocity[2]);
      api.angularVelocity.set(0, 0, 0);
      ballPositionRef.current = [...originPosition];
      velocityRef.current = [...nextVelocity];
      previousVelocityRef.current = [...nextVelocity];
      if (lastTouch?.teamId && lastTouch?.playerId) {
        lastTouchRef.current = {
          teamId: lastTouch.teamId,
          playerId: lastTouch.playerId,
        };
      }
      clearStallWatch();
      clearPossession();
      kickoffSetupRef.current = null;
    },
    [api, clearPossession, clearStallWatch]
  );

  const resetShotCharge = useCallback(() => {
    shotChargeStartAtRef.current = 0;
    shotChargeRatioRef.current = 0;
    shotChargingRef.current = false;
    shotChargeCooldownUntilRef.current = 0;
    spaceHeldRef.current = false;
    pendingAutoTapRef.current = null;
    emitShotChargeState(shotChargeIdleState);
  }, [emitShotChargeState, shotChargeIdleState]);

  const cancelShotCharge = useCallback(() => {
    spaceHeldRef.current = false;
    pendingAutoTapRef.current = null;
    shotChargingRef.current = false;
    shotChargeStartAtRef.current = 0;
    shotChargeRatioRef.current = 0;
    emitShotChargeState(shotChargeIdleState);
  }, [emitShotChargeState, shotChargeIdleState]);

  const releaseBall = useCallback(
    ({
      actor,
      type,
      targetPosition = null,
      targetPlayer = null,
      power = 1,
      triggerShotEvent = true,
      treatAsSave = false,
      triggerKickRelease = null,
    }) => {
      const now = getNowMs();
      const anchor = actorBallAnchor(actor, scale);
      const vector = buildLaunchVector({
        actor,
        targetPosition,
        targetPlayer,
        type,
        power,
        shotPowerMultiplier,
      });

      ballModeRef.current = BALL_MODES.RELEASED;
      releaseProfileRef.current = releaseProfileForType(type);
      possessionLockUntilRef.current = now + BALL_OWNERSHIP_CONFIG.RELEASE_CLAIM_LOCK_MS;
      releaseToLooseAtRef.current = now + BALL_OWNERSHIP_CONFIG.RELEASE_TO_LOOSE_MS;
      claimCandidateRef.current = null;
      contestCandidateRef.current = null;
      api.position.set(anchor[0], anchor[1], anchor[2]);
      api.velocity.set(vector[0], vector[1], vector[2]);
      api.angularVelocity.set(0, 0, 0);
      ballPositionRef.current = anchor;
      velocityRef.current = [...vector];
      previousVelocityRef.current = [...vector];
      lastTouchRef.current = actor?.teamId
        ? {
            teamId: actor.teamId,
            playerId: actor.playerId,
          }
        : lastTouchRef.current;
      clearStallWatch();
      clearPossession();
      kickoffSetupRef.current = null;

      if (triggerKickRelease) {
        emitKickRelease(triggerKickRelease);
      }

      if (triggerShotEvent) {
        if (treatAsSave) {
          emitShotEvent({
            type: "save",
            teamId: actor.teamId,
            actorId: actor.playerId,
            releasedAtMs: now,
          });
        } else if (type === "shot") {
          emitShotEvent({
            type: "shot",
            teamId: actor.teamId,
            actorId: actor.playerId,
            releasedAtMs: now,
          });
        }
      }
    },
    [
      api,
      clearPossession,
      clearStallWatch,
      emitKickRelease,
      emitShotEvent,
      scale,
      shotPowerMultiplier,
    ]
  );

  const resetBall = useCallback(
    (resetOptions = null) => {
      const requestedPosition = Array.isArray(resetOptions?.position)
        ? resetOptions.position
        : BALL_CONFIG.SPAWN_POSITION;
      const requestedActor =
        resetOptions?.attach === true && resetOptions?.actorId
          ? playersById[resetOptions.actorId] || null
          : null;

      directionRef.current = [0, 0, 0];
      possessionLockUntilRef.current = 0;
      releaseToLooseAtRef.current = 0;
      releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
      tackleCooldownUntilRef.current = 0;
      ballModeRef.current = BALL_MODES.LOOSE;
      kickoffSetupRef.current = null;
      claimCandidateRef.current = null;
      contestCandidateRef.current = null;
      clearPossession();
      clearStallWatch();
      resetShotCharge();
      outOfBoundsLockRef.current = false;
      triggeredZoneIdRef.current = null;

      if (requestedActor) {
        attachPossession(requestedActor);
        alignBallToActor(requestedActor);
        return;
      }

      placeStationaryBall(requestedPosition);
    },
    [
      alignBallToActor,
      attachPossession,
      clearPossession,
      placeStationaryBall,
      playersById,
      clearStallWatch,
      resetShotCharge,
    ]
  );

  const kickoffBall = useCallback(
    (kickoffSetup = null) => {
      directionRef.current = [0, 0, 0];
      possessionLockUntilRef.current = 0;
      releaseToLooseAtRef.current = 0;
      releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
      tackleCooldownUntilRef.current = 0;
      ballModeRef.current = BALL_MODES.LOOSE;
      claimCandidateRef.current = null;
      contestCandidateRef.current = null;
      clearPossession();
      clearStallWatch();
      resetShotCharge();
      outOfBoundsLockRef.current = false;
      triggeredZoneIdRef.current = null;

      const spotPosition = Array.isArray(kickoffSetup?.spotPosition)
        ? kickoffSetup.spotPosition
        : [0, 0, 0];
      const kickoffHeight = Math.max(0.55, scale * BALL_OWNERSHIP_CONFIG.FOLLOW_HEIGHT_MULTIPLIER);
      kickoffSetupRef.current =
        kickoffSetup?.takerId && kickoffSetup?.teamId
          ? {
              id: kickoffSetup.id || `kickoff-${kickoffSetup.teamId}-${kickoffSetup.takerId}`,
              teamId: kickoffSetup.teamId,
              takerId: kickoffSetup.takerId,
            }
          : null;
      placeStationaryBall([spotPosition[0], kickoffHeight, spotPosition[2]]);
    },
    [clearPossession, clearStallWatch, placeStationaryBall, resetShotCharge, scale]
  );

  const resolveLegalActor = useCallback(
    (command) => {
      const actor = playersById[command.actorId];
      if (!actor || actor.teamId !== command.teamId) {
        return { actor: null, accepted: false, treatAsSave: false };
      }

      const kickoffSetup = kickoffSetupRef.current;
      if (kickoffSetup?.takerId === actor.playerId && kickoffSetup?.teamId === actor.teamId) {
        return { actor, accepted: true, treatAsSave: false };
      }

      const currentPossession = possessionRef.current;
      if (
        currentPossession?.playerId === actor.playerId &&
        currentPossession?.teamId === actor.teamId
      ) {
        return { actor, accepted: true, treatAsSave: false };
      }

      const candidates = buildClaimCandidates(
        players,
        ballPositionRef.current,
        ballPositionRef.current[1],
        scale
      );
      const bestCandidate = candidates[0] || null;
      if (
        bestCandidate?.playerId === actor.playerId &&
        ballModeRef.current !== BALL_MODES.ATTACHED
      ) {
        return { actor: bestCandidate, accepted: true, treatAsSave: false };
      }

      const actorPosition = actor.position || actor.spawnPosition || [0, 0, 0];
      const actorDistance = Math.hypot(
        ballPositionRef.current[0] - actorPosition[0],
        ballPositionRef.current[2] - actorPosition[2]
      );
      const keeperSave =
        actor.role === PLAYER_ROLES.GOALKEEPER &&
        actorDistance <= BALL_OWNERSHIP_CONFIG.CLAIM_RADIUS + 0.6;

      return { actor, accepted: keeperSave, treatAsSave: keeperSave };
    },
    [players, playersById, scale]
  );

  useEffect(() => {
    if (resetRef) {
      resetRef.current = resetBall;
    }

    return () => {
      if (resetRef?.current === resetBall) {
        resetRef.current = null;
      }
    };
  }, [resetBall, resetRef]);

  useEffect(() => {
    if (kickoffRef) {
      kickoffRef.current = kickoffBall;
    }

    return () => {
      if (kickoffRef?.current === kickoffBall) {
        kickoffRef.current = null;
      }
    };
  }, [kickoffBall, kickoffRef]);

  useEffect(() => {
    if (!activePowerZone) {
      triggeredZoneIdRef.current = null;
    }
  }, [activePowerZone]);

  useEffect(() => {
    if (!controlsEnabled) {
      directionRef.current = [0, 0, 0];
      releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
      clearStallWatch();
      return;
    }

    kickoffSetupRef.current = null;
    ballModeRef.current = BALL_MODES.LOOSE;
    claimCandidateRef.current = null;
    contestCandidateRef.current = null;
    tackleCooldownUntilRef.current = 0;
    clearStallWatch();
    clearPossession();
    resetShotCharge();
  }, [clearPossession, clearStallWatch, controlsEnabled, resetShotCharge]);

  useEffect(() => {
    if (playerControlsEnabled) {
      return;
    }

    resetShotCharge();
  }, [playerControlsEnabled, resetShotCharge]);

  useEffect(() => {
    const unsubscribeVelocity = api.velocity.subscribe((nextVelocity) => {
      velocityRef.current = nextVelocity;
    });

    const unsubscribePosition = api.position.subscribe(([x, y, z]) => {
      ballPositionRef.current = [x, y, z];

      if (replayActive) {
        return;
      }

      if (
        onOutOfBounds &&
        !outOfBoundsLockRef.current &&
        (Math.abs(x) > BALL_CONFIG.OUT_OF_BOUNDS.X ||
          Math.abs(z) > BALL_CONFIG.OUT_OF_BOUNDS.Z ||
          y < BALL_CONFIG.OUT_OF_BOUNDS.Y)
      ) {
        outOfBoundsLockRef.current = true;
        onOutOfBounds({
          position: [x, y, z],
          velocity: [...velocityRef.current],
          mode: ballModeRef.current,
          possession: possessionRef.current ? { ...possessionRef.current } : null,
          lastTouch: lastTouchRef.current ? { ...lastTouchRef.current } : null,
        });

        if (outOfBoundsTimerRef.current) {
          clearTimeout(outOfBoundsTimerRef.current);
        }

        outOfBoundsTimerRef.current = setTimeout(() => {
          outOfBoundsLockRef.current = false;
        }, 400);
      }

      if (!activePowerZone || !onPowerZoneEnter) {
        return;
      }

      const [zoneX, zoneZ] = activePowerZone.position;
      const zoneRadius = activePowerZone.radius;
      const dx = x - zoneX;
      const dz = z - zoneZ;
      const isInsideZone = dx * dx + dz * dz <= zoneRadius * zoneRadius && y < 5;

      if (isInsideZone && triggeredZoneIdRef.current !== activePowerZone.id) {
        triggeredZoneIdRef.current = activePowerZone.id;
        onPowerZoneEnter(activePowerZone);
      }
    });

    return () => {
      unsubscribeVelocity();
      unsubscribePosition();
      if (outOfBoundsTimerRef.current) {
        clearTimeout(outOfBoundsTimerRef.current);
      }
    };
  }, [activePowerZone, api, onOutOfBounds, onPowerZoneEnter, replayActive]);

  useFrame(() => {
    const now = getNowMs();
    let [vx, vy, vz] = velocityRef.current;

    if (replayActive && replayFrameBall?.position) {
      const [px, py, pz] = replayFrameBall.position;
      const frameVelocity = replayFrameBall.velocity || [0, 0, 0];
      api.position.set(px, py, pz);
      api.velocity.set(frameVelocity[0], frameVelocity[1], frameVelocity[2]);
      api.angularVelocity.set(0, 0, 0);
      ballPositionRef.current = [px, py, pz];
      velocityRef.current = [...frameVelocity];
      previousVelocityRef.current = [...frameVelocity];
      ballModeRef.current = BALL_MODES.LOOSE;
      clearStallWatch();
      if (possessionRef.current) {
        clearPossession();
      }
      return;
    }

    if (emitBallSnapshot && now - lastSnapshotAtMsRef.current >= 32) {
      lastSnapshotAtMsRef.current = now;
      emitBallSnapshot({
        timestampMs: now,
        position: [...ballPositionRef.current],
        velocity: [vx, vy, vz],
        mode: ballModeRef.current,
        possession: possessionRef.current ? { ...possessionRef.current } : null,
      });
    }

    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
    const speedCap =
      ballModeRef.current === BALL_MODES.RELEASED
        ? releaseProfileRef.current.maxSpeed
        : BALL_CONFIG.MAX_SPEED * (speedMultiplier > 1 ? 1.35 : 1);
    if (speed > speedCap && ballModeRef.current !== BALL_MODES.ATTACHED) {
      const scaleVelocity = speedCap / speed;
      vx *= scaleVelocity;
      vy *= scaleVelocity;
      vz *= scaleVelocity;
      api.velocity.set(vx, vy, vz);
    }

    const groundThreshold = Math.max(scale, 0.55) + 0.08;
    if (
      ballModeRef.current === BALL_MODES.RELEASED &&
      ballPositionRef.current[1] <= groundThreshold &&
      previousVelocityRef.current[1] < -0.52 &&
      vy > releaseProfileRef.current.minBounceSpeed &&
      now - lastBounceAtMsRef.current > 70
    ) {
      lastBounceAtMsRef.current = now;
      vx *= releaseProfileRef.current.horizontalDamping;
      vy *= releaseProfileRef.current.bounceDamping;
      vz *= releaseProfileRef.current.horizontalDamping;
      api.velocity.set(vx, vy, vz);
    }

    if (controlsEnabled && (directionRef.current[0] !== 0 || directionRef.current[2] !== 0)) {
      api.applyForce(directionRef.current, [0, 0, 0]);

      if (controlAssistMultiplier > 1) {
        const directionalMagnitude = Math.hypot(directionRef.current[0], directionRef.current[2]);
        if (directionalMagnitude > 0.001) {
          const dirX = directionRef.current[0] / directionalMagnitude;
          const dirZ = directionRef.current[2] / directionalMagnitude;
          const perpX = -dirZ;
          const perpZ = dirX;
          const lateralVelocity = vx * perpX + vz * perpZ;
          const correctionMagnitude =
            -lateralVelocity * BALL_CONFIG.FORCE * 0.38 * controlAssistMultiplier;
          api.applyForce([perpX * correctionMagnitude, 0, perpZ * correctionMagnitude], [0, 0, 0]);
        }
      }
    }

    if (shotChargingRef.current) {
      if (possessionRef.current?.playerId !== controlledPlayerId) {
        shotChargingRef.current = false;
        shotChargeStartAtRef.current = 0;
        shotChargeRatioRef.current = 0;
        pendingAutoTapRef.current = null;
        emitShotChargeState(shotChargeIdleState);
      } else {
        const chargeDurationMs = Math.max(0, now - shotChargeStartAtRef.current);
        const chargeRatio = quantizeChargeRatio(chargeDurationMs / SHOT_METER_CONFIG.MAX_CHARGE_MS);
        const isPerfect =
          chargeRatio >= SHOT_METER_CONFIG.PERFECT_WINDOW_START &&
          chargeRatio <= SHOT_METER_CONFIG.PERFECT_WINDOW_END;

        if (Math.abs(chargeRatio - shotChargeRatioRef.current) > 0.0001) {
          shotChargeRatioRef.current = chargeRatio;
          emitShotChargeState({
            isCharging: true,
            chargeRatio,
            isPerfect,
            canShoot: true,
          });
        }
      }
    }

    const currentPossession = possessionRef.current;
    if (
      currentPossession?.teamId === playersById[controlledPlayerId]?.teamId &&
      currentPossession?.playerId === controlledPlayerId
    ) {
      const pendingAutoTap = pendingAutoTapRef.current;
      if (
        pendingAutoTap &&
        spaceHeldRef.current &&
        now <= pendingAutoTap.expiresAt &&
        !shotChargingRef.current
      ) {
        pendingAutoTapRef.current = null;
        const actor = playersById[controlledPlayerId];
        if (actor) {
          releaseBall({
            actor,
            type: "shot",
            power: SHOT_METER_CONFIG.MIN_CHARGE_RATIO,
            triggerKickRelease: {
              chargeRatio: SHOT_METER_CONFIG.MIN_CHARGE_RATIO,
              isPerfect: false,
              launchSpeed: SHOT_METER_CONFIG.MIN_LAUNCH_SPEED,
              upwardSpeed: SHOT_METER_CONFIG.MIN_UPWARD_SPEED,
              releasedAtMs: now,
            },
          });
        }
      }
    }

    if (ballModeRef.current === BALL_MODES.RELEASED && now >= releaseToLooseAtRef.current) {
      ballModeRef.current = BALL_MODES.LOOSE;
      releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
    }

    if (ballModeRef.current === BALL_MODES.ATTACHED) {
      clearStallWatch();
      const possessor = currentPossession ? playersById[currentPossession.playerId] : null;
      if (!possessor) {
        ballModeRef.current = BALL_MODES.LOOSE;
        releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
        clearPossession();
      } else {
        alignBallToActor(possessor);
        if (possessor.role === PLAYER_ROLES.GOALKEEPER) {
          contestCandidateRef.current = null;
          return;
        }

        const challengers = buildClaimCandidates(
          players,
          ballPositionRef.current,
          ballPositionRef.current[1],
          scale
        )
          .filter((candidate) => candidate.teamId !== possessor.teamId)
          .filter((candidate) => candidate.distance <= BALL_OWNERSHIP_CONFIG.CONTEST_RADIUS);
        const challenger = challengers[0] || null;

        if (challenger) {
          const currentContest = contestCandidateRef.current;
          if (currentContest?.playerId !== challenger.playerId) {
            contestCandidateRef.current = {
              playerId: challenger.playerId,
              startedAt: now,
            };
          } else if (now - currentContest.startedAt >= BALL_OWNERSHIP_CONFIG.CONTEST_CONFIRM_MS) {
            attachPossession(challenger);
            contestCandidateRef.current = null;
          }
        } else {
          contestCandidateRef.current = null;
        }
      }

      return;
    }

    if (kickoffSetupRef.current) {
      clearStallWatch();
      return;
    }

    if (controlsEnabled || now < possessionLockUntilRef.current) {
      clearStallWatch();
      return;
    }

    const candidates = buildClaimCandidates(
      players,
      ballPositionRef.current,
      ballPositionRef.current[1],
      scale
    );
    const bestCandidate = candidates[0] || null;
    const stallWatchEligible =
      playerControlsEnabled &&
      !currentPossession &&
      ballModeRef.current !== BALL_MODES.ATTACHED &&
      !replayActive;
    const currentPosition = ballPositionRef.current;
    const lowSpeed =
      Math.hypot(vx, vy, vz) <= BALL_STALL_RECOVERY_CONFIG.MAX_SPEED;
    const validPosition = isFiniteVector3(currentPosition);
    const anchorPosition = stallAnchorPositionRef.current;
    const anchorDistance =
      anchorPosition && validPosition ? distance2D(anchorPosition, currentPosition) : Infinity;
    const stalledInPlace =
      stallWatchEligible &&
      lowSpeed &&
      validPosition &&
      anchorPosition &&
      anchorDistance <= BALL_STALL_RECOVERY_CONFIG.MAX_TRAVEL_DISTANCE;

    if (stallWatchEligible && lowSpeed && validPosition && !anchorPosition) {
      stallAnchorPositionRef.current = [...currentPosition];
      stalledSinceAtRef.current = now;
    } else if (
      stallWatchEligible &&
      lowSpeed &&
      validPosition &&
      anchorPosition &&
      anchorDistance > BALL_STALL_RECOVERY_CONFIG.MAX_TRAVEL_DISTANCE
    ) {
      stallAnchorPositionRef.current = [...currentPosition];
      stalledSinceAtRef.current = now;
    } else if (!stallWatchEligible || !lowSpeed || !validPosition) {
      clearStallWatch();
    }

    if (
      stalledInPlace &&
      now - stalledSinceAtRef.current >= BALL_STALL_RECOVERY_CONFIG.HOLD_MS
    ) {
      if (bestCandidate?.distance <= BALL_OWNERSHIP_CONFIG.IMMEDIATE_CLAIM_RADIUS) {
        attachPossession(bestCandidate);
        alignBallToActor(bestCandidate);
      } else {
        ballModeRef.current = BALL_MODES.LOOSE;
        releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
        possessionLockUntilRef.current = 0;
        releaseToLooseAtRef.current = 0;
        claimCandidateRef.current = null;
        contestCandidateRef.current = null;
        clearPossession();
        placeStationaryBall(clampRecoveryPosition(currentPosition, scale));
      }

      clearStallWatch();
      previousVelocityRef.current = [0, 0, 0];
      return;
    }

    if (!bestCandidate) {
      claimCandidateRef.current = null;
      return;
    }

    clearStallWatch();

    const currentClaim = claimCandidateRef.current;
    if (currentClaim?.playerId !== bestCandidate.playerId) {
      if (bestCandidate.distance <= BALL_OWNERSHIP_CONFIG.IMMEDIATE_CLAIM_RADIUS) {
        attachPossession(bestCandidate);
        alignBallToActor(bestCandidate);
        releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
        claimCandidateRef.current = null;
        return;
      }

      claimCandidateRef.current = {
        playerId: bestCandidate.playerId,
        teamId: bestCandidate.teamId,
        startedAt: now,
      };
      return;
    }

    if (
      bestCandidate.distance <= BALL_OWNERSHIP_CONFIG.IMMEDIATE_CLAIM_RADIUS ||
      now - currentClaim.startedAt >= BALL_OWNERSHIP_CONFIG.CLAIM_CONFIRM_MS
    ) {
      attachPossession(bestCandidate);
      alignBallToActor(bestCandidate);
      releaseProfileRef.current = BALL_RELEASE_PROFILES.loose;
      claimCandidateRef.current = null;
    }

    previousVelocityRef.current = [vx, vy, vz];
  });

  return {
    actions: {
      alignBallToActor,
      attachPossession,
      cancelShotCharge,
      clearPossession,
      kickoffBall,
      placeStationaryBall,
      releaseBall,
      releaseLooseBall,
      resetBall,
      resetShotCharge,
      resolveLegalActor,
    },
    api,
    playersById,
    ref,
    refs: {
      appliedBallActionIdRef,
      appliedTackleCommandIdRef,
      ballModeRef,
      ballPositionRef,
      claimCandidateRef,
      contestCandidateRef,
      directionRef,
      kickoffSetupRef,
      lastTouchRef,
      pendingAutoTapRef,
      possessionLockUntilRef,
      possessionRef,
      releaseProfileRef,
      releaseToLooseAtRef,
      shotChargeCooldownUntilRef,
      shotChargeRatioRef,
      shotChargeStartAtRef,
      shotChargingRef,
      spaceHeldRef,
      tackleCooldownUntilRef,
      velocityRef,
    },
  };
}
