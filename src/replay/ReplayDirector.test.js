import { describe, expect, test } from "vitest";
import { createReplayDirector } from "./ReplayDirector";

function pushFrames(director, startMs, count) {
  for (let index = 0; index < count; index += 1) {
    director.pushFrame({
      timestampMs: startMs + index * 34,
      ball: {
        position: [index * 0.1, 1, -index * 0.2],
        velocity: [0, 0, -3],
      },
      players: [],
      keepers: [],
      cameraTarget: [0, 0, 0],
    });
  }
}

function captureGoalClip(director, baseMs, eventId) {
  pushFrames(director, baseMs, 18);
  director.armReplay({ type: "goal", id: eventId }, baseMs + 612);
  pushFrames(director, baseMs + 646, 10);
  director.update(baseMs + 1_400);
  director.stop();
}

describe("ReplayDirector", () => {
  test("arms and enters playing once enough post-event frames exist", () => {
    const director = createReplayDirector({
      PRE_EVENT_FRAMES: 10,
      POST_EVENT_FRAMES: 6,
      MAX_BUFFER_FRAMES: 64,
      FRAME_INTERVAL_MS: 34,
      COOLDOWN_MS: 200,
    });

    pushFrames(director, 0, 20);
    const armed = director.armReplay({ type: "goal", id: "evt-1" }, 680);
    expect(armed).toBe(true);

    pushFrames(director, 700, 12);
    let replayState = director.update(1100);
    expect(replayState.mode).toBe("playing");
    expect(replayState.isPlaying).toBe(true);
    expect(director.getCurrentFrame()).toBeTruthy();

    replayState = director.update(2400);
    expect(["playing", "cooldown"]).toContain(replayState.mode);
  });

  test("skip transitions playback to cooldown and then idle", () => {
    const director = createReplayDirector({
      PRE_EVENT_FRAMES: 6,
      POST_EVENT_FRAMES: 4,
      MAX_BUFFER_FRAMES: 48,
      FRAME_INTERVAL_MS: 34,
      COOLDOWN_MS: 120,
    });

    pushFrames(director, 0, 16);
    director.armReplay({ type: "save", id: "evt-2" }, 550);
    pushFrames(director, 560, 12);
    director.update(920);
    expect(director.getPublicState().mode).toBe("playing");

    const skipped = director.skip(980);
    expect(skipped).toBe(true);
    expect(director.getPublicState().mode).toBe("cooldown");

    director.update(1200);
    expect(director.getPublicState().mode).toBe("idle");
  });

  test("clones nested vectors so source mutation does not alter replay frames", () => {
    const director = createReplayDirector({
      PRE_EVENT_FRAMES: 1,
      POST_EVENT_FRAMES: 1,
      MAX_BUFFER_FRAMES: 16,
      FRAME_INTERVAL_MS: 34,
      COOLDOWN_MS: 100,
    });

    const sharedBallPosition = [0, 1, 0];
    const sharedBallVelocity = [0, 0, -2];
    const sharedPlayerPosition = [1, 0, -1];
    const sharedCameraTarget = [0.5, 0, -0.5];
    const sharedBallImpact = {
      contactPoint: [0.2, 0.3, 0.4],
      trail: [{ offset: [0.1, 0.2, 0.3] }],
    };
    const sharedPlayerTracking = {
      markers: [{ position: [2, 0, -2] }],
    };

    director.pushFrame({
      timestampMs: 0,
      ball: {
        position: sharedBallPosition,
        velocity: sharedBallVelocity,
        impact: sharedBallImpact,
      },
      players: [
        {
          playerId: "player_one",
          position: sharedPlayerPosition,
          rotation: [0, 0, 0],
          tracking: sharedPlayerTracking,
        },
      ],
      keepers: [],
      cameraTarget: sharedCameraTarget,
    });

    director.armReplay({ type: "goal", id: "evt-clone" }, 34);
    director.pushFrame({
      timestampMs: 34,
      ball: {
        position: [0.2, 1, -0.5],
        velocity: [0, 0, -3],
        impact: {
          contactPoint: [0.4, 0.5, 0.6],
          trail: [{ offset: [0.7, 0.8, 0.9] }],
        },
      },
      players: [
        {
          playerId: "player_one",
          position: [1.1, 0, -1.2],
          rotation: [0, 0.2, 0],
          tracking: { markers: [{ position: [3, 0, -3] }] },
        },
      ],
      keepers: [{ teamId: "teamTwo", position: [0, 0, 0], rotation: [0, 0, 0], stats: { hops: [1] } }],
      cameraTarget: [0.1, 0, -0.1],
    });

    director.update(68);

    // Mutate original shared vectors after capture.
    sharedBallPosition[2] = 999;
    sharedBallVelocity[0] = 999;
    sharedPlayerPosition[0] = 999;
    sharedCameraTarget[0] = 999;
    sharedBallImpact.contactPoint[1] = 999;
    sharedBallImpact.trail[0].offset[0] = 999;
    sharedPlayerTracking.markers[0].position[0] = 999;

    const firstFrame = director.getCurrentFrame();
    expect(firstFrame.ball.position[2]).not.toBe(999);
    expect(firstFrame.ball.velocity[0]).not.toBe(999);
    expect(firstFrame.players[0].position[0]).not.toBe(999);
    expect(firstFrame.ball.impact.contactPoint[1]).not.toBe(999);
    expect(firstFrame.ball.impact.trail[0].offset[0]).not.toBe(999);
    expect(firstFrame.players[0].tracking.markers[0].position[0]).not.toBe(999);
    expect(firstFrame.cameraTarget[0]).not.toBe(999);
  });

  test("archives goal clips and can replay them as highlights", () => {
    const director = createReplayDirector({
      PRE_EVENT_FRAMES: 6,
      POST_EVENT_FRAMES: 4,
      MAX_BUFFER_FRAMES: 48,
      MAX_ARCHIVED_CLIPS: 4,
      FRAME_INTERVAL_MS: 34,
      COOLDOWN_MS: 120,
    });

    captureGoalClip(director, 0, "evt-highlight");

    const archivedClips = director.getArchivedClips();
    expect(archivedClips).toHaveLength(1);
    expect(archivedClips[0].eventId).toBe("evt-highlight");

    const started = director.playArchivedClip(archivedClips[0].id, 2_000, {
      playlistIndex: 0,
      playlistLength: 1,
    });

    expect(started).toBe(true);
    expect(director.getPublicState()).toMatchObject({
      isPlaying: true,
      source: "highlights",
      playlistIndex: 0,
      playlistLength: 1,
    });
    expect(director.getCurrentFrame()).toBeTruthy();
  });

  test("caps archived clips at the configured limit", () => {
    const director = createReplayDirector({
      PRE_EVENT_FRAMES: 4,
      POST_EVENT_FRAMES: 3,
      MAX_BUFFER_FRAMES: 64,
      MAX_ARCHIVED_CLIPS: 2,
      FRAME_INTERVAL_MS: 34,
      COOLDOWN_MS: 120,
    });

    captureGoalClip(director, 0, "evt-1");
    captureGoalClip(director, 2_000, "evt-2");
    captureGoalClip(director, 4_000, "evt-3");

    expect(director.getArchivedClips().map((clip) => clip.eventId)).toEqual(["evt-2", "evt-3"]);
  });

  test("clears the rolling live buffer without dropping archived clips", () => {
    const director = createReplayDirector({
      PRE_EVENT_FRAMES: 4,
      POST_EVENT_FRAMES: 3,
      MAX_BUFFER_FRAMES: 64,
      MAX_ARCHIVED_CLIPS: 2,
      FRAME_INTERVAL_MS: 34,
      COOLDOWN_MS: 120,
    });

    captureGoalClip(director, 0, "evt-buffer");
    pushFrames(director, 2_000, 6);
    expect(director.getBufferedFrameCount()).toBeGreaterThan(0);

    director.clearLiveBuffer();

    expect(director.getBufferedFrameCount()).toBe(0);
    expect(director.getArchivedClips()).toHaveLength(1);
  });
});
