import { useCallback, useEffect, useRef } from "react";
import { KICKOFF_CONFIG, REPLAY_CONFIG } from "../config/gameConfig";
import useReplayFlow from "./useReplayFlow";

export default function useReplayPresentation({
  clearCpuAutomationState,
  createEmptyHighlightPlaylistState,
  goalResetTimeoutRef,
  nowMs,
  replayDirectorRef,
  replayState,
  setReplayFrame,
  setReplayState,
  startKickoffRestart,
}) {
  const highlightPlaylistRef = useRef(createEmptyHighlightPlaylistState());
  const pendingGoalReplayResetRef = useRef(null);

  const syncReplayDirectorState = useCallback(() => {
    setReplayState(replayDirectorRef.current.getPublicState());
    setReplayFrame(replayDirectorRef.current.getCurrentFrame());
  }, [replayDirectorRef, setReplayFrame, setReplayState]);

  const stopHighlightPlaylist = useCallback(() => {
    highlightPlaylistRef.current = createEmptyHighlightPlaylistState();
    replayDirectorRef.current.stop();
    syncReplayDirectorState();
  }, [createEmptyHighlightPlaylistState, replayDirectorRef, syncReplayDirectorState]);

  const playHighlightClipAtIndex = useCallback(
    (clipIndex) => {
      const clipIds = highlightPlaylistRef.current.clipIds;
      if (clipIndex < 0 || clipIndex >= clipIds.length) {
        stopHighlightPlaylist();
        return false;
      }

      highlightPlaylistRef.current = {
        ...highlightPlaylistRef.current,
        active: true,
        currentIndex: clipIndex,
        playbackStarted: false,
      };
      replayDirectorRef.current.stop();
      const started = replayDirectorRef.current.playArchivedClip(clipIds[clipIndex], nowMs(), {
        playlistIndex: clipIndex,
        playlistLength: clipIds.length,
      });

      if (!started) {
        stopHighlightPlaylist();
        return false;
      }

      syncReplayDirectorState();
      return true;
    },
    [nowMs, replayDirectorRef, stopHighlightPlaylist, syncReplayDirectorState]
  );

  const advanceHighlightPlaylist = useCallback(() => {
    const nextIndex = highlightPlaylistRef.current.currentIndex + 1;
    return playHighlightClipAtIndex(nextIndex);
  }, [playHighlightClipAtIndex]);

  const {
    cancelForHalftime,
    skipReplay,
    startHighlightPlayback,
  } = useReplayFlow({
    advanceHighlightPlaylist,
    clearCpuAutomationState,
    highlightPlaylistRef,
    nowMs,
    playHighlightClipAtIndex,
    replayDirectorRef,
    replayState,
    setReplayFrame,
    setReplayState,
    syncReplayDirectorState,
  });

  const queuePendingGoalReplayReset = useCallback((eventId, kickoffTeamId) => {
    pendingGoalReplayResetRef.current = {
      eventId,
      kickoffTeamId,
      playbackStarted: false,
    };
  }, []);

  const clearPendingGoalReplayReset = useCallback(() => {
    pendingGoalReplayResetRef.current = null;
    if (goalResetTimeoutRef.current) {
      clearTimeout(goalResetTimeoutRef.current);
      goalResetTimeoutRef.current = null;
    }
  }, [goalResetTimeoutRef]);

  const resetReplayPresentationState = useCallback(() => {
    highlightPlaylistRef.current = createEmptyHighlightPlaylistState();
    clearPendingGoalReplayReset();
  }, [clearPendingGoalReplayReset, createEmptyHighlightPlaylistState]);

  useEffect(() => {
    const pendingReplayReset = pendingGoalReplayResetRef.current;
    if (!pendingReplayReset) {
      return;
    }

    const isMatchingReplay = replayState.eventId === pendingReplayReset.eventId;
    if (replayState.isPlaying && isMatchingReplay) {
      pendingReplayReset.playbackStarted = true;
      return;
    }

    const replayFinished =
      pendingReplayReset.playbackStarted &&
      !replayState.isPlaying &&
      (isMatchingReplay ||
        replayState.mode === REPLAY_CONFIG.STATE.COOLDOWN ||
        replayState.mode === REPLAY_CONFIG.STATE.IDLE);
    const replayFailedToStart = isMatchingReplay && replayState.mode === REPLAY_CONFIG.STATE.IDLE;
    if (!replayFinished && !replayFailedToStart) {
      return;
    }

    clearPendingGoalReplayReset();
    startKickoffRestart(pendingReplayReset.kickoffTeamId, KICKOFF_CONFIG.POST_GOAL_DELAY_MS);
  }, [
    clearPendingGoalReplayReset,
    replayState.eventId,
    replayState.isPlaying,
    replayState.mode,
    startKickoffRestart,
  ]);

  useEffect(
    () => () => {
      highlightPlaylistRef.current = createEmptyHighlightPlaylistState();
      clearPendingGoalReplayReset();
    },
    [clearPendingGoalReplayReset, createEmptyHighlightPlaylistState]
  );

  return {
    cancelForHalftime,
    clearPendingGoalReplayReset,
    queuePendingGoalReplayReset,
    resetReplayPresentationState,
    skipReplay,
    startHighlightPlayback,
  };
}
