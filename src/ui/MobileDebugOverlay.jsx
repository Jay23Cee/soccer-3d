export default function MobileDebugOverlay({
  activeProfile,
  controlMode,
  mobileInputState,
  possessionState,
  runtimePolicy,
  shotMeterState,
}) {
  return (
    <aside className="mobile-debug-overlay" data-testid="mobile-debug-overlay">
      <strong>Mobile Debug</strong>
      <span>Mode: {runtimePolicy.interactionMode}</span>
      <span>Form: {runtimePolicy.formFactor}</span>
      <span>Input: {runtimePolicy.inputSource}</span>
      <span>Pointers: {mobileInputState.activePointerCount}</span>
      <span>
        Raw: {mobileInputState.rawJoystickVector.x.toFixed(2)}, {mobileInputState.rawJoystickVector.z.toFixed(2)}
      </span>
      <span>
        Move: {mobileInputState.resolvedMovementVector.x.toFixed(2)}, {mobileInputState.resolvedMovementVector.z.toFixed(2)}
      </span>
      <span>Control: {controlMode}</span>
      <span>Player: {activeProfile.label}</span>
      <span>
        Possession: {possessionState ? `${possessionState.teamId}:${possessionState.playerId}` : "loose"}
      </span>
      <span>
        Shoot: {shotMeterState.isCharging ? `charging ${Math.round(shotMeterState.chargeRatio * 100)}%` : "idle"}
      </span>
      <span>
        Actions: {Object.entries(mobileInputState.actionStates)
          .map(([actionId, state]) => `${actionId}:${state}`)
          .join(" | ")}
      </span>
    </aside>
  );
}
