import { useCallback, useRef } from "react";

const SHOT_CHARGE_IDLE = {
  isCharging: false,
  chargeRatio: 0,
  isPerfect: false,
  canShoot: false,
};

export default function useBallRuleBridge({
  onBallSnapshot,
  onKickRelease,
  onPossessionChange,
  onShotChargeChange,
  onShotEvent,
  onTackleResolved,
}) {
  const lastPossessionRef = useRef(null);
  const lastShotChargeStateRef = useRef(SHOT_CHARGE_IDLE);

  const emitBallSnapshot = useCallback(
    (snapshot) => {
      onBallSnapshot?.(snapshot);
    },
    [onBallSnapshot]
  );

  const emitKickRelease = useCallback(
    (kickRelease) => {
      onKickRelease?.(kickRelease);
    },
    [onKickRelease]
  );

  const emitPossessionChange = useCallback(
    (nextPossession) => {
      if (!onPossessionChange) {
        return;
      }

      const previous = lastPossessionRef.current;
      const previousTeamId = previous?.teamId || null;
      const previousPlayerId = previous?.playerId || null;
      const nextTeamId = nextPossession?.teamId || null;
      const nextPlayerId = nextPossession?.playerId || null;
      if (previousTeamId === nextTeamId && previousPlayerId === nextPlayerId) {
        return;
      }

      lastPossessionRef.current = nextPossession
        ? { teamId: nextTeamId, playerId: nextPlayerId }
        : null;
      onPossessionChange(lastPossessionRef.current);
    },
    [onPossessionChange]
  );

  const emitShotChargeState = useCallback(
    (nextState) => {
      if (!onShotChargeChange) {
        return;
      }

      const safeState = {
        ...SHOT_CHARGE_IDLE,
        ...nextState,
      };
      const previousState = lastShotChargeStateRef.current;
      const changed =
        previousState.isCharging !== safeState.isCharging ||
        previousState.isPerfect !== safeState.isPerfect ||
        previousState.canShoot !== safeState.canShoot ||
        Math.abs(previousState.chargeRatio - safeState.chargeRatio) > 0.0001;

      if (!changed) {
        return;
      }

      lastShotChargeStateRef.current = safeState;
      onShotChargeChange(safeState);
    },
    [onShotChargeChange]
  );

  const emitShotEvent = useCallback(
    (shotEvent) => {
      onShotEvent?.(shotEvent);
    },
    [onShotEvent]
  );

  const emitTackleResolution = useCallback(
    (command, accepted) => {
      if (!onTackleResolved || !command?.id) {
        return;
      }

      onTackleResolved({
        id: command.id,
        accepted,
        actorId: command.actorId,
        teamId: command.teamId,
        carrierId: command.carrierId || null,
      });
    },
    [onTackleResolved]
  );

  return {
    emitBallSnapshot,
    emitKickRelease,
    emitPossessionChange,
    emitShotChargeState,
    emitShotEvent,
    emitTackleResolution,
    shotChargeIdleState: SHOT_CHARGE_IDLE,
  };
}
