import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BALL_BODY_NAME } from "./config/gameConfig";
import useBallCommandAdapter from "./ball/useBallCommandAdapter";
import useBallPhysicsRuntime from "./ball/useBallPhysicsRuntime";
import useBallRuleBridge from "./ball/useBallRuleBridge";

function SoccerBallModel({
  scale,
  resetRef,
  kickoffRef,
  ballActionCommand,
  onBallActionResolved,
  tackleCommand,
  onTackleResolved,
  controlsEnabled,
  mapMovementKeyToForce,
  players = [],
  controlledPlayerId = null,
  controlledTeamId = "teamOne",
  playerControlsEnabled = false,
  shotControlBridgeRef = null,
  onOutOfBounds,
  activePowerZone,
  onPowerZoneEnter,
  speedMultiplier = 1,
  shotPowerMultiplier = 1,
  controlAssistMultiplier = 1,
  onShotChargeChange,
  onKickRelease,
  onBallSnapshot,
  onPossessionChange,
  onShotEvent,
  replayActive = false,
  replayFrameBall = null,
}) {
  const { scene } = useGLTF("/ball/scene.gltf");
  const ballScene = useMemo(() => scene.clone(), [scene]);
  const ballRuleBridge = useBallRuleBridge({
    onBallSnapshot,
    onKickRelease,
    onPossessionChange,
    onShotChargeChange,
    onShotEvent,
    onTackleResolved,
  });
  const ballRuntime = useBallPhysicsRuntime({
    activePowerZone,
    ballRuleBridge,
    controlAssistMultiplier,
    controlledPlayerId,
    controlsEnabled,
    kickoffRef,
    onOutOfBounds,
    onPowerZoneEnter,
    playerControlsEnabled,
    players,
    replayActive,
    replayFrameBall,
    resetRef,
    scale,
    shotPowerMultiplier,
    speedMultiplier,
  });

  useBallCommandAdapter({
    api: ballRuntime.api,
    ballActionCommand,
    ballRuleBridge,
    controlledPlayerId,
    controlledTeamId,
    controlsEnabled,
    mapMovementKeyToForce,
    onBallActionResolved,
    playerControlsEnabled,
    playersById: ballRuntime.playersById,
    replayActive,
    runtime: ballRuntime,
    scale,
    shotControlBridgeRef,
    shotPowerMultiplier,
    speedMultiplier,
    tackleCommand,
  });

  useEffect(() => {
    ballScene.traverse((child) => {
      if (child.isMesh) {
        child.material = new THREE.MeshStandardMaterial({
          map: child.material.map,
          normalMap: child.material.normalMap,
          metalness: 0.4,
          roughness: 0.2,
          envMapIntensity: 1,
        });
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [ballScene]);

  return (
    <group ref={ballRuntime.ref} name={BALL_BODY_NAME} scale={[scale, scale, scale]}>
      <primitive object={ballScene} castShadow receiveShadow />
    </group>
  );
}

useGLTF.preload("/ball/scene.gltf");

export default SoccerBallModel;
