import { useCallback, useEffect, useRef, useState } from "react";
import { MATCH_STATS_CONFIG, TEAM_IDS } from "../config/gameConfig";
import { PUBLIC_GAME_CONFIG } from "../config/runtimePublicGameConfig";
import { MATCH_EVENT_TYPES } from "../match/events";

const TEAM_BY_ID = {
  [TEAM_IDS.TEAM_ONE]: PUBLIC_GAME_CONFIG.teams.teamOne,
  [TEAM_IDS.TEAM_TWO]: PUBLIC_GAME_CONFIG.teams.teamTwo,
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function createInitialMatchStats() {
  return {
    momentum: 0,
    possession: {
      teamOne: 0.5,
      teamTwo: 0.5,
    },
    shots: {
      teamOne: 0,
      teamTwo: 0,
    },
    onTarget: {
      teamOne: 0,
      teamTwo: 0,
    },
    saves: {
      teamOne: 0,
      teamTwo: 0,
    },
  };
}

export default function useMatchEvents({
  createClockLabel,
  nowMs,
  replayDirectorRef,
  timeLeft,
}) {
  const [matchEvent, setMatchEvent] = useState(null);
  const [matchStats, setMatchStats] = useState(() => createInitialMatchStats());
  const [eventTimeline, setEventTimeline] = useState([]);
  const matchEventIdRef = useRef(0);

  const appendTimelineEvent = useCallback((event) => {
    setEventTimeline((currentTimeline) =>
      [event, ...currentTimeline].slice(0, MATCH_STATS_CONFIG.MAX_TIMELINE_ITEMS)
    );
  }, []);

  const updateMomentum = useCallback((teamId, swingAmount) => {
    const swing = teamId === TEAM_IDS.TEAM_ONE ? swingAmount : -swingAmount;
    setMatchStats((previousStats) => ({
      ...previousStats,
      momentum: clamp(previousStats.momentum + swing, -1, 1),
    }));
  }, []);

  const emitTelemetryEvent = useCallback(
    (type, payload = {}) => {
      const nextId = `evt-${++matchEventIdRef.current}`;
      const teamName = TEAM_BY_ID[payload.teamId]?.name || payload.teamName;
      const event = {
        id: nextId,
        type,
        teamId: payload.teamId || null,
        teamName,
        label: payload.label || null,
        clockLabel: createClockLabel(timeLeft),
        createdAtMs: nowMs(),
      };

      appendTimelineEvent(event);
      return event;
    },
    [appendTimelineEvent, createClockLabel, nowMs, timeLeft]
  );

  const handleShotEvent = useCallback(
    (shotEvent) => {
      if (!shotEvent || !shotEvent.type) {
        return;
      }

      const teamId = shotEvent.teamId || TEAM_IDS.TEAM_ONE;

      switch (shotEvent.type) {
        case MATCH_EVENT_TYPES.SHOT: {
          setMatchStats((previousStats) => ({
            ...previousStats,
            shots: {
              ...previousStats.shots,
              [teamId]: (previousStats.shots[teamId] || 0) + 1,
            },
            onTarget: {
              ...previousStats.onTarget,
              [teamId]: (previousStats.onTarget[teamId] || 0) + 1,
            },
          }));
          updateMomentum(teamId, MATCH_STATS_CONFIG.MOMENTUM_SHOT_SWING);
          emitTelemetryEvent(MATCH_EVENT_TYPES.SHOT, { teamId });
          break;
        }
        case MATCH_EVENT_TYPES.SAVE: {
          setMatchStats((previousStats) => ({
            ...previousStats,
            saves: {
              ...previousStats.saves,
              [teamId]: (previousStats.saves[teamId] || 0) + 1,
            },
          }));
          updateMomentum(teamId, MATCH_STATS_CONFIG.MOMENTUM_SAVE_SWING);
          const telemetryEvent = emitTelemetryEvent(MATCH_EVENT_TYPES.SAVE, { teamId });
          setMatchEvent({
            type: MATCH_EVENT_TYPES.SAVE,
            teamName: telemetryEvent.teamName,
            id: telemetryEvent.id,
          });
          replayDirectorRef.current.armReplay(
            {
              type: MATCH_EVENT_TYPES.SAVE,
              id: telemetryEvent.id,
            },
            nowMs()
          );
          break;
        }
        case MATCH_EVENT_TYPES.BALL_POP:
          // Ball-pop is a control event and should not impact shot/save metrics.
          emitTelemetryEvent(MATCH_EVENT_TYPES.BALL_POP, { teamId });
          break;
        default:
          break;
      }
    },
    [emitTelemetryEvent, nowMs, replayDirectorRef, updateMomentum]
  );

  const resetMatchEvents = useCallback(() => {
    setMatchEvent(null);
    setMatchStats(createInitialMatchStats());
    setEventTimeline([]);
  }, []);

  useEffect(() => {
    if (!matchEvent) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      setMatchEvent((current) => (current?.id === matchEvent.id ? null : current));
    }, 1800);

    return () => clearTimeout(timeout);
  }, [matchEvent]);

  return {
    emitTelemetryEvent,
    eventTimeline,
    handleShotEvent,
    matchEvent,
    matchStats,
    resetMatchEvents,
    setMatchEvent,
    setMatchStats,
    updateMomentum,
  };
}
