import React from "react";
import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CAMERA_CONFIG } from "../config/gameConfig";

let frameCallback;

vi.mock("@react-three/fiber", () => ({
  useFrame: (callback) => {
    frameCallback = callback;
  },
}));

import CameraDirector from "./CameraDirector";

function tickFrame(elapsedTimeSeconds) {
  act(() => {
    frameCallback?.({
      clock: {
        elapsedTime: elapsedTimeSeconds,
      },
    });
  });
}

function createCameraTelemetryRef() {
  return {
    current: {
      mode: CAMERA_CONFIG.MODES.BROADCAST_WIDE,
      position: [0, 0, 0],
      target: [0, 0, 0],
      fov: CAMERA_CONFIG.FOV.BROADCAST_WIDE,
    },
  };
}

function createMockCamera() {
  const position = {
    x: 12,
    y: 28,
    z: 44,
    set: vi.fn((x, y, z) => {
      position.x = x;
      position.y = y;
      position.z = z;
    }),
  };

  return {
    position,
    lookAt: vi.fn(),
    fov: 0,
    updateProjectionMatrix: vi.fn(),
  };
}

function latestCameraState(cameraTelemetryRef) {
  return cameraTelemetryRef.current;
}

function distanceBetween(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

describe("CameraDirector", () => {
  it("writes camera telemetry to the shared ref while updating the camera", () => {
    const cameraTelemetryRef = createCameraTelemetryRef();
    const camera = createMockCamera();

    render(
      <CameraDirector
        cameraRef={{ current: camera }}
        cameraTelemetryRef={cameraTelemetryRef}
        mode={CAMERA_CONFIG.MODES.BUILD_UP}
        ballPosition={[0, 0, 0]}
        playerPositions={[[0, 0, 0]]}
        goalkeeperPositions={[[0, 0, 0]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
      />
    );

    tickFrame(0.2);
    tickFrame(0.25);
    tickFrame(0.35);

    expect(latestCameraState(cameraTelemetryRef).mode).toBe(CAMERA_CONFIG.MODES.BUILD_UP);
    expect(latestCameraState(cameraTelemetryRef).target).toHaveLength(3);
    expect(camera.position.set).toHaveBeenCalled();
    expect(camera.updateProjectionMatrix).toHaveBeenCalled();
  });

  it("uses replay mode telemetry and follows replay frame camera target", () => {
    const cameraTelemetryRef = createCameraTelemetryRef();
    const camera = createMockCamera();

    render(
      <CameraDirector
        cameraRef={{ current: camera }}
        cameraTelemetryRef={cameraTelemetryRef}
        mode={CAMERA_CONFIG.MODES.REPLAY}
        ballPosition={[0, 0, 0]}
        playerPositions={[[0, 0, 0]]}
        goalkeeperPositions={[[0, 0, 0]]}
        replayFrame={{
          ball: { position: [4, 1, -6] },
          cameraTarget: [18, 7, -14],
        }}
        isReplay
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.05);
    }

    const replayState = latestCameraState(cameraTelemetryRef);
    expect(replayState.mode).toBe(CAMERA_CONFIG.MODES.REPLAY);
    expect(replayState.target[0]).toBeCloseTo(18, 0);
    expect(replayState.target[1]).toBeCloseTo(7, 0);
    expect(replayState.target[2]).toBeCloseTo(-14, 0);
  });

  it("applies tighter framing during goal replays", () => {
    const saveReplayTelemetryRef = createCameraTelemetryRef();
    const saveReplayCamera = createMockCamera();
    const saveReplayRender = render(
      <CameraDirector
        cameraRef={{ current: saveReplayCamera }}
        cameraTelemetryRef={saveReplayTelemetryRef}
        mode={CAMERA_CONFIG.MODES.REPLAY}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={{
          ball: { position: [8, 1, -12] },
          cameraTarget: [6, 7, -10],
        }}
        isReplay
        replayEventType="save"
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.05);
    }

    const saveReplayState = latestCameraState(saveReplayTelemetryRef);
    saveReplayRender.unmount();

    const goalReplayTelemetryRef = createCameraTelemetryRef();
    const goalReplayCamera = createMockCamera();
    render(
      <CameraDirector
        cameraRef={{ current: goalReplayCamera }}
        cameraTelemetryRef={goalReplayTelemetryRef}
        mode={CAMERA_CONFIG.MODES.REPLAY}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={{
          ball: { position: [8, 1, -12] },
          cameraTarget: [6, 7, -10],
        }}
        isReplay
        replayEventType="goal"
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(2 + step * 0.05);
    }

    const goalReplayState = latestCameraState(goalReplayTelemetryRef);
    expect(goalReplayState.fov).toBeLessThan(saveReplayState.fov);
    expect(distanceBetween(goalReplayState.position, goalReplayState.target)).toBeLessThan(
      distanceBetween(saveReplayState.position, saveReplayState.target)
    );
  });

  it("keeps non-goal replays on the existing framing", () => {
    const baselineReplayTelemetryRef = createCameraTelemetryRef();
    const baselineReplayCamera = createMockCamera();
    const baselineReplayRender = render(
      <CameraDirector
        cameraRef={{ current: baselineReplayCamera }}
        cameraTelemetryRef={baselineReplayTelemetryRef}
        mode={CAMERA_CONFIG.MODES.REPLAY}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={{
          ball: { position: [8, 1, -12] },
          cameraTarget: [6, 7, -10],
        }}
        isReplay
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.05);
    }

    const baselineReplayState = latestCameraState(baselineReplayTelemetryRef);
    baselineReplayRender.unmount();

    const saveReplayTelemetryRef = createCameraTelemetryRef();
    const saveReplayCamera = createMockCamera();
    render(
      <CameraDirector
        cameraRef={{ current: saveReplayCamera }}
        cameraTelemetryRef={saveReplayTelemetryRef}
        mode={CAMERA_CONFIG.MODES.REPLAY}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={{
          ball: { position: [8, 1, -12] },
          cameraTarget: [6, 7, -10],
        }}
        isReplay
        replayEventType="save"
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(2 + step * 0.05);
    }

    const saveReplayState = latestCameraState(saveReplayTelemetryRef);
    expect(saveReplayState.fov).toBeCloseTo(baselineReplayState.fov, 1);
    expect(distanceBetween(saveReplayState.position, baselineReplayState.position)).toBeLessThan(1);
  });

  it("does not force camera position while in free roam mode", () => {
    const cameraTelemetryRef = createCameraTelemetryRef();
    const camera = createMockCamera();

    render(
      <CameraDirector
        cameraRef={{ current: camera }}
        cameraTelemetryRef={cameraTelemetryRef}
        mode={CAMERA_CONFIG.MODES.FREE_ROAM}
        ballPosition={[0, 0, 0]}
        playerPositions={[[0, 0, 0]]}
        goalkeeperPositions={[[0, 0, 0]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
      />
    );

    tickFrame(0.2);

    expect(camera.position.set).not.toHaveBeenCalled();
    expect(latestCameraState(cameraTelemetryRef).mode).toBe(CAMERA_CONFIG.MODES.FREE_ROAM);
  });

  it("uses the landing hero camera target and drifts over midfield while idle", () => {
    const cameraTelemetryRef = createCameraTelemetryRef();
    const camera = createMockCamera();

    render(
      <CameraDirector
        cameraRef={{ current: camera }}
        cameraTelemetryRef={cameraTelemetryRef}
        mode={CAMERA_CONFIG.MODES.LANDING_HERO}
        ballPosition={[0, 0, 0]}
        playerPositions={[[0, 0, 0]]}
        goalkeeperPositions={[[0, 0, 0]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="idle"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.08);
    }

    const firstLandingState = latestCameraState(cameraTelemetryRef);

    for (let step = 0; step < 30; step += 1) {
      tickFrame(4 + step * 0.08);
    }

    const laterLandingState = latestCameraState(cameraTelemetryRef);
    expect(laterLandingState.mode).toBe(CAMERA_CONFIG.MODES.LANDING_HERO);
    expect(laterLandingState.target[0]).toBeCloseTo(CAMERA_CONFIG.LANDING_HERO.TARGET[0], 0);
    expect(laterLandingState.target[1]).toBeCloseTo(CAMERA_CONFIG.LANDING_HERO.TARGET[1], 0);
    expect(laterLandingState.target[2]).toBeCloseTo(CAMERA_CONFIG.LANDING_HERO.TARGET[2], 0);
    expect(distanceBetween(firstLandingState.position, laterLandingState.position)).toBeGreaterThan(2);
  });

  it("emits broadcast-wide mode and updates camera transforms", () => {
    const cameraTelemetryRef = createCameraTelemetryRef();
    const camera = createMockCamera();

    render(
      <CameraDirector
        cameraRef={{ current: camera }}
        cameraTelemetryRef={cameraTelemetryRef}
        mode={CAMERA_CONFIG.MODES.BROADCAST_WIDE}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
      />
    );

    tickFrame(0.2);
    tickFrame(0.35);

    expect(camera.position.set).toHaveBeenCalled();
    expect(latestCameraState(cameraTelemetryRef).mode).toBe(CAMERA_CONFIG.MODES.BROADCAST_WIDE);
  });

  it("tightens broadcast-wide framing for mobile landscape", () => {
    const desktopTelemetryRef = createCameraTelemetryRef();
    const desktopCamera = createMockCamera();
    const desktopRender = render(
      <CameraDirector
        cameraRef={{ current: desktopCamera }}
        cameraTelemetryRef={desktopTelemetryRef}
        mode={CAMERA_CONFIG.MODES.BROADCAST_WIDE}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.05);
    }

    const desktopState = latestCameraState(desktopTelemetryRef);
    desktopRender.unmount();

    const mobileTelemetryRef = createCameraTelemetryRef();
    const mobileCamera = createMockCamera();
    render(
      <CameraDirector
        cameraRef={{ current: mobileCamera }}
        cameraTelemetryRef={mobileTelemetryRef}
        mode={CAMERA_CONFIG.MODES.BROADCAST_WIDE}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
        cameraPresentation={{ useMobileLandscapeFraming: true }}
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(2 + step * 0.05);
    }

    const mobileState = latestCameraState(mobileTelemetryRef);
    expect(mobileState.fov).toBeLessThan(desktopState.fov);
    expect(distanceBetween(mobileState.position, mobileState.target)).toBeLessThan(
      distanceBetween(desktopState.position, desktopState.target)
    );
  });

  it("tightens replay framing for mobile landscape without changing the replay target", () => {
    const desktopTelemetryRef = createCameraTelemetryRef();
    const desktopCamera = createMockCamera();
    const desktopRender = render(
      <CameraDirector
        cameraRef={{ current: desktopCamera }}
        cameraTelemetryRef={desktopTelemetryRef}
        mode={CAMERA_CONFIG.MODES.REPLAY}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={{
          ball: { position: [8, 1, -12] },
          cameraTarget: [6, 7, -10],
        }}
        isReplay
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.05);
    }

    const desktopState = latestCameraState(desktopTelemetryRef);
    desktopRender.unmount();

    const mobileTelemetryRef = createCameraTelemetryRef();
    const mobileCamera = createMockCamera();
    render(
      <CameraDirector
        cameraRef={{ current: mobileCamera }}
        cameraTelemetryRef={mobileTelemetryRef}
        mode={CAMERA_CONFIG.MODES.REPLAY}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={{
          ball: { position: [8, 1, -12] },
          cameraTarget: [6, 7, -10],
        }}
        isReplay
        introProgress={0}
        gameState="in_play"
        cameraPresentation={{ useMobileLandscapeFraming: true }}
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(2 + step * 0.05);
    }

    const mobileState = latestCameraState(mobileTelemetryRef);
    expect(mobileState.target[0]).toBeCloseTo(desktopState.target[0], 1);
    expect(mobileState.target[1]).toBeCloseTo(desktopState.target[1], 1);
    expect(mobileState.target[2]).toBeCloseTo(desktopState.target[2], 1);
    expect(mobileState.fov).toBeLessThan(desktopState.fov);
    expect(distanceBetween(mobileState.position, mobileState.target)).toBeLessThan(
      distanceBetween(desktopState.position, desktopState.target)
    );
  });

  it("does not change untouched camera modes when mobile landscape framing is enabled", () => {
    const desktopTelemetryRef = createCameraTelemetryRef();
    const desktopCamera = createMockCamera();
    const desktopRender = render(
      <CameraDirector
        cameraRef={{ current: desktopCamera }}
        cameraTelemetryRef={desktopTelemetryRef}
        mode={CAMERA_CONFIG.MODES.ATTACKING_THIRD}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.05);
    }

    const desktopState = latestCameraState(desktopTelemetryRef);
    desktopRender.unmount();

    const mobileTelemetryRef = createCameraTelemetryRef();
    const mobileCamera = createMockCamera();
    render(
      <CameraDirector
        cameraRef={{ current: mobileCamera }}
        cameraTelemetryRef={mobileTelemetryRef}
        mode={CAMERA_CONFIG.MODES.ATTACKING_THIRD}
        ballPosition={[8, 1, -12]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
        cameraPresentation={{ useMobileLandscapeFraming: true }}
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(2 + step * 0.05);
    }

    const mobileState = latestCameraState(mobileTelemetryRef);
    expect(mobileState.fov).toBeCloseTo(desktopState.fov, 1);
    expect(distanceBetween(mobileState.position, desktopState.position)).toBeLessThan(1);
    expect(distanceBetween(mobileState.target, desktopState.target)).toBeLessThan(1);
  });

  it("keeps the full-time end orbit centered on the presentation target while orbiting", () => {
    const cameraTelemetryRef = createCameraTelemetryRef();
    const camera = createMockCamera();

    render(
      <CameraDirector
        cameraRef={{ current: camera }}
        cameraTelemetryRef={cameraTelemetryRef}
        mode={CAMERA_CONFIG.MODES.END_ORBIT}
        ballPosition={[12, 0, -18]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="ended"
      />
    );

    for (let step = 0; step < 36; step += 1) {
      tickFrame(0.2 + step * 0.08);
    }
    const firstOrbitState = latestCameraState(cameraTelemetryRef);

    for (let step = 0; step < 36; step += 1) {
      tickFrame(4 + step * 0.08);
    }
    const laterOrbitState = latestCameraState(cameraTelemetryRef);

    expect(laterOrbitState.mode).toBe(CAMERA_CONFIG.MODES.END_ORBIT);
    expect(laterOrbitState.target[0]).toBeCloseTo(CAMERA_CONFIG.END_PRESENTATION.TARGET[0], 0);
    expect(laterOrbitState.target[1]).toBeCloseTo(CAMERA_CONFIG.END_PRESENTATION.TARGET[1], 0);
    expect(laterOrbitState.target[2]).toBeCloseTo(CAMERA_CONFIG.END_PRESENTATION.TARGET[2], 0);
    expect(distanceBetween(firstOrbitState.position, laterOrbitState.position)).toBeGreaterThan(8);
  });

  it("keeps the full-time camera static for reduced-motion users", () => {
    const cameraTelemetryRef = createCameraTelemetryRef();
    const camera = createMockCamera();

    render(
      <CameraDirector
        cameraRef={{ current: camera }}
        cameraTelemetryRef={cameraTelemetryRef}
        mode={CAMERA_CONFIG.MODES.END_ORBIT}
        ballPosition={[12, 0, -18]}
        playerPositions={[[0, 0, 0], [18, 0, 12]]}
        goalkeeperPositions={[[0, 0, -70], [0, 0, 70]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="ended"
        prefersReducedMotion
      />
    );

    for (let step = 0; step < 40; step += 1) {
      tickFrame(0.2 + step * 0.08);
    }
    const firstStaticState = latestCameraState(cameraTelemetryRef);

    for (let step = 0; step < 40; step += 1) {
      tickFrame(5 + step * 0.08);
    }
    const laterStaticState = latestCameraState(cameraTelemetryRef);

    expect(laterStaticState.mode).toBe(CAMERA_CONFIG.MODES.END_ORBIT);
    expect(laterStaticState.target[0]).toBeCloseTo(CAMERA_CONFIG.END_PRESENTATION.TARGET[0], 0);
    expect(laterStaticState.target[1]).toBeCloseTo(CAMERA_CONFIG.END_PRESENTATION.TARGET[1], 0);
    expect(laterStaticState.target[2]).toBeCloseTo(CAMERA_CONFIG.END_PRESENTATION.TARGET[2], 0);
    expect(distanceBetween(laterStaticState.position, firstStaticState.position)).toBeLessThan(1.5);
  });

  it("places goal-line camera on opposite sides for opposite attacking directions", () => {
    const positiveTelemetryRef = createCameraTelemetryRef();
    const positiveCamera = createMockCamera();
    const positiveRender = render(
      <CameraDirector
        cameraRef={{ current: positiveCamera }}
        cameraTelemetryRef={positiveTelemetryRef}
        mode={CAMERA_CONFIG.MODES.GOAL_LINE}
        ballPosition={[0, 0, 42]}
        playerPositions={[[0, 0, 0]]}
        goalkeeperPositions={[[0, 0, 0]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(0.2 + step * 0.05);
    }

    const positiveZ = latestCameraState(positiveTelemetryRef).position[2];
    positiveRender.unmount();

    const negativeTelemetryRef = createCameraTelemetryRef();
    const negativeCamera = createMockCamera();
    render(
      <CameraDirector
        cameraRef={{ current: negativeCamera }}
        cameraTelemetryRef={negativeTelemetryRef}
        mode={CAMERA_CONFIG.MODES.GOAL_LINE}
        ballPosition={[0, 0, -42]}
        playerPositions={[[0, 0, 0]]}
        goalkeeperPositions={[[0, 0, 0]]}
        replayFrame={null}
        isReplay={false}
        introProgress={0}
        gameState="in_play"
      />
    );

    for (let step = 0; step < 30; step += 1) {
      tickFrame(2 + step * 0.05);
    }

    const negativeZ = latestCameraState(negativeTelemetryRef).position[2];
    expect(positiveZ).toBeGreaterThan(0);
    expect(negativeZ).toBeLessThan(0);
  });
});
