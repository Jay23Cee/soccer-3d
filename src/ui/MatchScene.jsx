import React, { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import {
  Environment,
  Html,
  OrbitControls,
  PerspectiveCamera,
} from "@react-three/drei";
import { Physics } from "@react-three/cannon";
import { OUTFIELD_STATES } from "../ai/outfieldController";
import CameraDirector from "../camera/CameraDirector";
import {
  CAMERA_CONFIG,
  GAME_STATES,
  GOAL_CONFIG,
  GOALKEEPER_PROFILES,
  INTRO_CONFIG,
  PLAYER_IDS,
  TEAM_IDS,
  TEAM_ONE_PLAYER_IDS,
} from "../config/gameConfig";
import GoalNet from "../GoalNet";
import SoccerBallModel from "../SoccerBallModel";
import SoccerField from "../SoccerField";
import SoccerPlayer from "../SoccerPlayer";
import {
  getPlayerProfile,
  lerp,
} from "../app/appHelpers";
import ReplayWorldLabel from "./ReplayWorldLabel";
import {
  resolveGoalkeeperAnimationState,
  resolveOutfieldAnimationState,
} from "../playerAnimation";

function LoadingFallback() {
  return (
    <Html center>
      <div className="loading-pill">Loading 3D assets...</div>
    </Html>
  );
}

function IntroSequenceOverlay({ introProgress, teamOneName, teamTwoName }) {
  const countdown = Math.max(1, Math.ceil((1 - introProgress) * 4));

  return (
    <Html center>
      <div className="intro-pill">
        <p>
          {teamOneName.toUpperCase()} vs {teamTwoName.toUpperCase()}
        </p>
        <p>Kickoff in {countdown}</p>
      </div>
    </Html>
  );
}

export default function MatchScene({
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
  cameraPresentation,
  cameraRef,
  cameraTelemetryRef,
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
  showReplayWorldLabel = true,
  shotControlBridgeRef,
  shadowMapSize,
  shotPowerMultiplier,
  speedMultiplier,
  tackleCommand,
  teamOne,
  teamTwo,
}) {
  const replayBallPosition = replayFrame?.ball?.position || null;
  const liveBallPosition = ballSnapshot?.position || [0, 0, 0];
  const cameraBallPosition = replayBallPosition || liveBallPosition;
  const freeRoamCameraEnabled = activeCameraMode === CAMERA_CONFIG.MODES.FREE_ROAM;
  const ballActors = useMemo(
    () => [
      ...PLAYER_IDS.map((playerId) => {
        const profile = getPlayerProfile(playerId);
        const state = playerStates[playerId];
        return {
          ...profile,
          playerId,
          position: state?.position || profile.spawnPosition,
          rotation: state?.rotation || profile.spawnRotation,
        };
      }),
      ...Object.values(GOALKEEPER_PROFILES).map((keeperProfile) => {
        const keeper = goalkeeperState[keeperProfile.teamId];
        return {
          ...keeperProfile,
          position: keeper?.position || keeperProfile.spawnPosition,
          rotation: keeper?.rotation || keeperProfile.spawnRotation,
        };
      }),
    ],
    [goalkeeperState, playerStates]
  );
  const playerPositionsForCamera = useMemo(
    () =>
      PLAYER_IDS.map((playerId) => {
        const profile = getPlayerProfile(playerId);
        const state = playerStates[playerId];
        return state?.position || [...(profile.spawnPosition || profile.startPosition)];
      }),
    [playerStates]
  );
  const goalkeeperPositionsForCamera = useMemo(
    () => [goalkeeperState.teamOne.position, goalkeeperState.teamTwo.position],
    [goalkeeperState.teamOne.position, goalkeeperState.teamTwo.position]
  );
  const cameraPlayerPositions =
    replayFrame?.players?.map((player) => player.position) || playerPositionsForCamera;
  const cameraKeeperPositions =
    replayFrame?.keepers?.map((keeper) => keeper.position) || goalkeeperPositionsForCamera;
  const replayLabelPosition = replayFrame?.ball?.position
    ? [
        replayFrame.ball.position[0],
        Math.max(18, replayFrame.ball.position[1] + 20),
        replayFrame.ball.position[2],
      ]
    : [0, 18, 0];
  const activePlayerProfile = getPlayerProfile(activePlayerId);
  const activePlayerPosition =
    playerStates[activePlayerId]?.position ||
    [...(activePlayerProfile.spawnPosition || activePlayerProfile.startPosition)];
  const cameraPosition = useMemo(() => {
    const basePosition =
      gameState === GAME_STATES.IDLE
        ? [...CAMERA_CONFIG.LANDING_HERO.BASE_POSITION]
        : gameState !== GAME_STATES.INTRO
          ? [...INTRO_CONFIG.CAMERA_END]
          : [
              lerp(INTRO_CONFIG.CAMERA_START[0], INTRO_CONFIG.CAMERA_END[0], introProgress),
              lerp(INTRO_CONFIG.CAMERA_START[1], INTRO_CONFIG.CAMERA_END[1], introProgress),
              lerp(INTRO_CONFIG.CAMERA_START[2], INTRO_CONFIG.CAMERA_END[2], introProgress),
            ];

    return [
      basePosition[0] + cameraNudge[0],
      basePosition[1] + cameraNudge[1],
      basePosition[2] + cameraNudge[2],
    ];
  }, [cameraNudge, gameState, introProgress]);
  const cameraFov =
    gameState === GAME_STATES.IDLE
      ? CAMERA_CONFIG.FOV.LANDING_HERO
      : gameState === GAME_STATES.INTRO
        ? lerp(INTRO_CONFIG.CAMERA_START_FOV, INTRO_CONFIG.CAMERA_END_FOV, introProgress)
        : INTRO_CONFIG.CAMERA_END_FOV;

  return (
    <Canvas
      shadows="percentage"
      dpr={canvasDpr}
      style={{ height: "100%", width: "100%" }}
      gl={{ antialias: true }}
    >
      <PerspectiveCamera ref={cameraRef} makeDefault position={cameraPosition} fov={cameraFov} />
      <CameraDirector
        cameraRef={cameraRef}
        mode={activeCameraMode}
        ballPosition={cameraBallPosition}
        playerPositions={cameraPlayerPositions}
        goalkeeperPositions={cameraKeeperPositions}
        activePlayerPosition={activePlayerPosition}
        replayFrame={replayFrame}
        isReplay={replayState.isPlaying}
        replayEventType={replayState.eventType}
        introProgress={introProgress}
        gameState={gameState}
        cameraNudge={cameraNudge}
        cameraPresentation={cameraPresentation}
        prefersReducedMotion={prefersReducedMotion}
        cameraTelemetryRef={cameraTelemetryRef}
      />
      <fog attach="fog" args={["#061423", 120, 410]} />
      <hemisphereLight skyColor="#8fcfff" groundColor="#11283f" intensity={0.62} />
      <directionalLight
        position={[28, 45, 26]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
      />
      <Environment preset="city" />

      <OrbitControls
        enablePan
        enabled={gameState !== GAME_STATES.INTRO && freeRoamCameraEnabled && !cameraSelectionLocked}
        maxPolarAngle={Math.PI / 2}
        minPolarAngle={0}
        maxDistance={340}
        minDistance={55}
        target={[0, 0, 0]}
      />

      <Suspense fallback={<LoadingFallback />}>
        <Physics gravity={[0, -9.81, 0]} iterations={12} tolerance={0.0001}>
          <SoccerField activePowerZone={activePowerZone} />

          {PLAYER_IDS.map((playerId) => {
            const profile = getPlayerProfile(playerId);
            const replayPlayer = replayFrame?.players?.find((item) => item.playerId === playerId);
            const playerState = playerStates[playerId] || {
              position: [...profile.startPosition],
              rotation: [...profile.startRotation],
            };
            const renderedPosition = replayPlayer?.position || playerState.position;
            const renderedRotation = replayPlayer?.rotation || playerState.rotation;
            const isTeamOnePlayer = TEAM_ONE_PLAYER_IDS.includes(playerId);
            const outfieldAiState = outfieldAiStates[playerId];
            const animationState = isTeamOnePlayer
              ? playerId === activePlayerId
                ? playerOneAnimationState
                : resolveOutfieldAnimationState(outfieldAiState)
              : resolveOutfieldAnimationState(outfieldAiState);
            const animationBlend = isTeamOnePlayer
              ? playerId === activePlayerId && playerControlsEnabled && isSprintHeld
                ? 1
                : outfieldAiState?.mode === OUTFIELD_STATES.RECEIVE ||
                    outfieldAiState?.mode === OUTFIELD_STATES.SUPPORT
                  ? 0.65
                  : 0.2
              : outfieldAiState?.mode === OUTFIELD_STATES.PRESS
                ? 0.9
                : outfieldAiState?.mode === OUTFIELD_STATES.CARRY ||
                    outfieldAiState?.mode === OUTFIELD_STATES.SUPPORT ||
                    outfieldAiState?.mode === OUTFIELD_STATES.RECEIVE
                  ? 0.7
                  : 0.2;

            return (
              <SoccerPlayer
                key={playerId}
                playerId={playerId}
                position={renderedPosition}
                rotation={renderedRotation}
                isActive={playerId === activePlayerId && isTeamOnePlayer}
                kitVariant={isTeamOnePlayer ? "primary" : "secondary"}
                animationState={animationState}
                animationBlend={animationBlend}
                celebrationLevel={celebrationLevel}
              />
            );
          })}

          {[
            { id: "keeper-team-one", teamKey: TEAM_IDS.TEAM_ONE, kitVariant: "primary" },
            { id: "keeper-team-two", teamKey: TEAM_IDS.TEAM_TWO, kitVariant: "secondary" },
          ].map((keeperEntry) => {
            const keeper = goalkeeperState[keeperEntry.teamKey];
            const replayKeeper = replayFrame?.keepers?.find(
              (entry) => entry.teamId === keeperEntry.teamKey
            );

            return (
              <SoccerPlayer
                key={keeperEntry.id}
                playerId={keeperEntry.id}
                position={replayKeeper?.position || keeper.position}
                rotation={replayKeeper?.rotation || keeper.rotation}
                isActive={false}
                kitVariant={keeperEntry.kitVariant}
                animationState={resolveGoalkeeperAnimationState(keeper.mode)}
                animationBlend={0.9}
                isGoalkeeper
                celebrationLevel={celebrationLevel * 0.5}
              />
            );
          })}

          {matchStarted && (
            <SoccerBallModel
              key={`ball-${ballScale.toFixed(1)}`}
              scale={ballScale}
              resetRef={ballResetRef}
              kickoffRef={kickoffRef}
              ballActionCommand={ballActionCommand}
              onBallActionResolved={handleBallActionResolved}
              tackleCommand={tackleCommand}
              onTackleResolved={handleTackleResolved}
              controlsEnabled={ballControlsEnabled}
              mapMovementKeyToForce={mapMovementKeyToForce}
              players={ballActors}
              controlledPlayerId={activePlayerId}
              controlledTeamId={TEAM_IDS.TEAM_ONE}
              playerControlsEnabled={playerControlsEnabled}
              shotControlBridgeRef={shotControlBridgeRef}
              onOutOfBounds={handleOutOfBounds}
              activePowerZone={activePowerZone}
              onPowerZoneEnter={handlePowerZoneEnter}
              speedMultiplier={speedMultiplier}
              shotPowerMultiplier={shotPowerMultiplier}
              controlAssistMultiplier={controlAssistMultiplier}
              onShotChargeChange={handleShotChargeChange}
              onKickRelease={handleKickRelease}
              onBallSnapshot={handleBallSnapshot}
              onPossessionChange={handlePossessionChange}
              onShotEvent={handleShotEvent}
              replayActive={replayState.isPlaying}
              replayFrameBall={replayFrame?.ball || null}
            />
          )}

          <GoalNet
            position={[0, 0.5, -78]}
            scale={GOAL_CONFIG.SCALE}
            rotation={[0, 0, 0]}
            goalId={goalAssignments.negativeZ}
            goalSide="negativeZ"
            active={canScore}
            onGoal={handleGoal}
          />
          <GoalNet
            position={[0, 0.5, 78]}
            scale={GOAL_CONFIG.SCALE}
            rotation={[0, Math.PI, 0]}
            goalId={goalAssignments.positiveZ}
            goalSide="positiveZ"
            active={canScore}
            onGoal={handleGoal}
          />
        </Physics>

        {gameState === GAME_STATES.INTRO && (
          <IntroSequenceOverlay
            introProgress={introProgress}
            teamOneName={teamOne.name}
            teamTwoName={teamTwo.name}
          />
        )}

        <ReplayWorldLabel
          visible={showReplayWorldLabel && replayPresentationActive}
          position={replayLabelPosition}
          source={replayState.source}
          playlistIndex={replayState.playlistIndex}
          playlistLength={replayState.playlistLength}
        />
      </Suspense>
    </Canvas>
  );
}
