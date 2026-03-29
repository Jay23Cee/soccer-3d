import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { KICKOFF_CONFIG, REPLAY_CONFIG, TEAM_IDS } from "../config/gameConfig";
import { createEmptyHighlightPlaylistState } from "../app/appHelpers";
import useReplayPresentation from "./useReplayPresentation";

function createReplayDirector({
  archivedClips = [],
  initialFrame = null,
  initialState,
} = {}) {
  let frame = initialFrame;
  let publicState = {
    mode: REPLAY_CONFIG.STATE.IDLE,
    isPlaying: false,
    canSkip: false,
    eventType: null,
    eventId: null,
    currentPlaybackIndex: 0,
    totalPlaybackFrames: 0,
    source: null,
    playlistIndex: 0,
    playlistLength: 0,
    ...initialState,
  };

  return {
    getArchivedClips: vi.fn(() => archivedClips),
    getCurrentFrame: vi.fn(() => frame),
    getPublicState: vi.fn(() => ({ ...publicState })),
    playArchivedClip: vi.fn((clipId, _nowMs, metadata = {}) => {
      frame = {
        ball: {
          position: [0, 4, 0],
        },
      };
      publicState = {
        ...publicState,
        mode: REPLAY_CONFIG.STATE.PLAYING,
        isPlaying: true,
        canSkip: true,
        eventId: clipId,
        source: "highlights",
        playlistIndex: metadata.playlistIndex ?? 0,
        playlistLength: metadata.playlistLength ?? archivedClips.length,
      };
      return true;
    }),
    skip: vi.fn(() => {
      publicState = {
        ...publicState,
        mode: REPLAY_CONFIG.STATE.COOLDOWN,
        isPlaying: false,
        canSkip: false,
      };
    }),
    stop: vi.fn(() => {
      frame = null;
      publicState = {
        ...publicState,
        mode: REPLAY_CONFIG.STATE.IDLE,
        isPlaying: false,
        canSkip: false,
        eventId: null,
        source: null,
      };
      return { ...publicState };
    }),
    update: vi.fn(() => ({ ...publicState })),
  };
}

function ReplayPresentationHarness({
  actionsRef,
  clearCpuAutomationState,
  director,
  goalResetTimeoutRef,
  nowMs,
  onSnapshot,
  startKickoffRestart,
}) {
  const replayDirectorRef = React.useRef(director);
  const [replayState, setReplayState] = React.useState(() => director.getPublicState());
  const [replayFrame, setReplayFrame] = React.useState(() => director.getCurrentFrame());

  const api = useReplayPresentation({
    clearCpuAutomationState,
    createEmptyHighlightPlaylistState,
    goalResetTimeoutRef,
    nowMs,
    replayDirectorRef,
    replayState,
    setReplayFrame,
    setReplayState,
    startKickoffRestart,
  });

  React.useEffect(() => {
    actionsRef.current = {
      ...api,
      setReplayFrame,
      setReplayState,
    };
  }, [actionsRef, api, setReplayFrame, setReplayState]);

  React.useEffect(() => {
    onSnapshot({
      replayFrame,
      replayState,
    });
  }, [onSnapshot, replayFrame, replayState]);

  return null;
}

function renderReplayPresentation({
  archivedClips = [],
  initialFrame = null,
  initialState,
} = {}) {
  let latestSnapshot = null;
  const actionsRef = {
    current: null,
  };
  const clearCpuAutomationState = vi.fn();
  const director = createReplayDirector({
    archivedClips,
    initialFrame,
    initialState,
  });
  const goalResetTimeoutRef = {
    current: null,
  };
  const startKickoffRestart = vi.fn();

  const result = render(
    <ReplayPresentationHarness
      actionsRef={actionsRef}
      clearCpuAutomationState={clearCpuAutomationState}
      director={director}
      goalResetTimeoutRef={goalResetTimeoutRef}
      nowMs={() => 1000}
      onSnapshot={(nextSnapshot) => {
        latestSnapshot = nextSnapshot;
      }}
      startKickoffRestart={startKickoffRestart}
    />
  );

  return {
    ...result,
    actionsRef,
    clearCpuAutomationState,
    director,
    getSnapshot: () => latestSnapshot,
    startKickoffRestart,
  };
}

describe("useReplayPresentation", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("cancelForHalftime stops replay playback and clears the rendered frame", () => {
    vi.useFakeTimers();

    const { actionsRef, director, getSnapshot } = renderReplayPresentation({
      initialFrame: {
        ball: {
          position: [3, 4, 5],
        },
      },
      initialState: {
        mode: REPLAY_CONFIG.STATE.PLAYING,
        isPlaying: true,
        canSkip: true,
        eventId: "goal-1",
        source: "live",
      },
    });

    act(() => {
      actionsRef.current.cancelForHalftime();
    });

    expect(director.stop).toHaveBeenCalledTimes(1);
    expect(getSnapshot()).toMatchObject({
      replayFrame: null,
      replayState: {
        isPlaying: false,
        mode: REPLAY_CONFIG.STATE.IDLE,
        source: null,
      },
    });
  });

  test("queues a post-goal kickoff only after the matching replay has finished", () => {
    vi.useFakeTimers();

    const { actionsRef, startKickoffRestart } = renderReplayPresentation();

    act(() => {
      actionsRef.current.queuePendingGoalReplayReset("goal-1", TEAM_IDS.TEAM_TWO);
      actionsRef.current.setReplayState((current) => ({
        ...current,
        eventId: "goal-1",
        isPlaying: true,
        mode: REPLAY_CONFIG.STATE.PLAYING,
        source: "live",
      }));
    });

    expect(startKickoffRestart).not.toHaveBeenCalled();

    act(() => {
      actionsRef.current.setReplayState((current) => ({
        ...current,
        eventId: "goal-1",
        isPlaying: false,
        mode: REPLAY_CONFIG.STATE.IDLE,
        source: "live",
      }));
    });

    expect(startKickoffRestart).toHaveBeenCalledTimes(1);
    expect(startKickoffRestart).toHaveBeenCalledWith(
      TEAM_IDS.TEAM_TWO,
      KICKOFF_CONFIG.POST_GOAL_DELAY_MS
    );
  });

  test("starts archived highlight playback and skipReplay advances the playlist", () => {
    vi.useFakeTimers();

    const { actionsRef, director, getSnapshot } = renderReplayPresentation({
      archivedClips: [
        { id: "clip-1" },
        { id: "clip-2" },
      ],
    });

    let started = false;
    act(() => {
      started = actionsRef.current.startHighlightPlayback();
    });

    expect(started).toBe(true);
    expect(director.playArchivedClip).toHaveBeenNthCalledWith(
      1,
      "clip-1",
      1000,
      expect.objectContaining({
        playlistIndex: 0,
        playlistLength: 2,
      })
    );
    expect(getSnapshot().replayState).toMatchObject({
      canSkip: true,
      isPlaying: true,
      playlistIndex: 0,
      playlistLength: 2,
      source: "highlights",
    });

    act(() => {
      actionsRef.current.skipReplay();
    });

    expect(director.playArchivedClip).toHaveBeenNthCalledWith(
      2,
      "clip-2",
      1000,
      expect.objectContaining({
        playlistIndex: 1,
        playlistLength: 2,
      })
    );
  });
});
