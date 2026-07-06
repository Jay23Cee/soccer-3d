import { useCallback, useEffect } from "react";
import { REPLAY_CONFIG } from "../config/gameConfig";
import useReplayOrchestration from "./useReplayOrchestration";

export default function useReplayFlow({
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
}) {
  useReplayOrchestration({
    replayDirectorRef,
    setReplayState,
    setReplayFrame,
    nowMs,
  });

  const startHighlightPlayback = useCallback(() => {
    const clips = replayDirectorRef.current.getArchivedClips();
    if (clips.length === 0) {
      return false;
    }

    highlightPlaylistRef.current = {
      active: true,
      clipIds: clips.map((clip) => clip.id),
      currentIndex: -1,
      playbackStarted: false,
    };
    return playHighlightClipAtIndex(0);
  }, [highlightPlaylistRef, playHighlightClipAtIndex, replayDirectorRef]);

  const skipReplay = useCallback(() => {
    if (!replayState.canSkip) {
      return false;
    }

    if (replayState.source === "highlights") {
      advanceHighlightPlaylist();
      return true;
    }

    replayDirectorRef.current.skip(nowMs());
    syncReplayDirectorState();
    return true;
  }, [
    advanceHighlightPlaylist,
    nowMs,
    replayDirectorRef,
    replayState.canSkip,
    replayState.source,
    syncReplayDirectorState,
  ]);

  const cancelForHalftime = useCallback(() => {
    const stoppedState = replayDirectorRef.current.stop();
    setReplayState(stoppedState);
    setReplayFrame(null);
    syncReplayDirectorState();
    return stoppedState;
  }, [replayDirectorRef, setReplayFrame, setReplayState, syncReplayDirectorState]);

  useEffect(() => {
    const highlightPlaylist = highlightPlaylistRef.current;
    if (!highlightPlaylist.active) {
      return;
    }

    if (replayState.source === "highlights" && replayState.isPlaying) {
      highlightPlaylist.playbackStarted = true;
      return;
    }

    if (!highlightPlaylist.playbackStarted || replayState.source !== "highlights") {
      return;
    }

    if (
      replayState.mode === REPLAY_CONFIG.STATE.COOLDOWN ||
      replayState.mode === REPLAY_CONFIG.STATE.IDLE
    ) {
      advanceHighlightPlaylist();
    }
  }, [
    advanceHighlightPlaylist,
    highlightPlaylistRef,
    replayState.isPlaying,
    replayState.mode,
    replayState.source,
  ]);

  useEffect(() => {
    clearCpuAutomationState();
  }, [clearCpuAutomationState, replayState.isPlaying]);

  return {
    cancelForHalftime,
    skipReplay,
    startHighlightPlayback,
  };
}
