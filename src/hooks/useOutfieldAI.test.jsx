import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createInitialTeamAttackMemory,
  createScenarioPlayerStates,
} from "../app/appHelpers";
import { createInitialOutfieldAiState, updateOutfieldController } from "../ai/outfieldController";
import { AI_CONFIG, OUTFIELD_ROSTER, TEAM_IDS } from "../config/gameConfig";
import {
  buildTeamGoalTargets,
  createInitialTeamAttackDirections,
} from "../match/teamDirections";
import useOutfieldAI from "./useOutfieldAI";

function createInitialOutfieldAiStates(roster = OUTFIELD_ROSTER) {
  return roster.reduce((aiStates, player) => {
    aiStates[player.playerId] = createInitialOutfieldAiState(player.spawnPosition);
    return aiStates;
  }, {});
}

function OutfieldAiHarness({
  actionRef,
  initialActivePlayerId = "player_one",
  initialBallSnapshot,
  initialPlayerStates,
  initialPossessionState,
  onSnapshot,
  queueBallActionCommand,
}) {
  const [activePlayerId, setActivePlayerId] = React.useState(initialActivePlayerId);
  const [ballSnapshot, setBallSnapshot] = React.useState(initialBallSnapshot);
  const [playerStates, setPlayerStates] = React.useState(initialPlayerStates);
  const [possessionState, setPossessionState] = React.useState(initialPossessionState);
  const [outfieldAiStates, setOutfieldAiStates] = React.useState(() =>
    createInitialOutfieldAiStates()
  );
  const aiLastUpdateAtRef = React.useRef(0);
  const nowValueRef = React.useRef(0);
  const teamAttackMemoryRef = React.useRef(createInitialTeamAttackMemory());
  const nowMs = React.useCallback(() => {
    nowValueRef.current += AI_CONFIG.UPDATE_INTERVAL_MS;
    return nowValueRef.current;
  }, []);

  useOutfieldAI({
    enabled: true,
    ballSnapshot,
    outfieldAiStates,
    possessionState,
    playerStates,
    protectedPossessionTeamId: null,
    difficulty: "hard",
    aiPaceMultiplier: 1.15,
    aiConfig: AI_CONFIG,
    roster: OUTFIELD_ROSTER,
    activePlayerId,
    teamGoalTargets: buildTeamGoalTargets(createInitialTeamAttackDirections()),
    createInitialOutfieldAiState,
    updateOutfieldController,
    queueBallActionCommand,
    setPlayerStates,
    setOutfieldAiStates,
    aiLastUpdateAtRef,
    nowMs,
    teamAttackMemoryRef,
  });

  React.useEffect(() => {
    actionRef.current = {
      setActivePlayerId,
      setBallSnapshot,
      setPossessionState,
    };
  }, [actionRef]);

  React.useEffect(() => {
    onSnapshot({
      activePlayerId,
      ballSnapshot,
      outfieldAiStates,
      playerStates,
      possessionState,
    });
  }, [activePlayerId, ballSnapshot, onSnapshot, outfieldAiStates, playerStates, possessionState]);

  return null;
}

function renderOutfieldAi({ ballSnapshot, playerStates, possessionState }) {
  let latestSnapshot = null;
  const actionRef = {
    current: null,
  };
  const queueBallActionCommand = vi.fn(() => true);

  const result = render(
    <OutfieldAiHarness
      actionRef={actionRef}
      initialBallSnapshot={ballSnapshot}
      initialPlayerStates={playerStates}
      initialPossessionState={possessionState}
      onSnapshot={(nextSnapshot) => {
        latestSnapshot = nextSnapshot;
      }}
      queueBallActionCommand={queueBallActionCommand}
    />
  );

  return {
    ...result,
    actionRef,
    getSnapshot: () => latestSnapshot,
    queueBallActionCommand,
  };
}

function renderOutfieldAiWithUnstableQueue({ ballSnapshot, playerStates, possessionState }) {
  let latestSnapshot = null;
  const queuedCommands = [];

  function UnstableQueueHarness() {
    const [queueVersion, setQueueVersion] = React.useState(0);
    const actionRef = React.useRef(null);

    React.useEffect(() => {
      const timer = setInterval(() => {
        setQueueVersion((currentVersion) => currentVersion + 1);
      }, 20);

      return () => clearInterval(timer);
    }, []);

    const queueBallActionCommand = React.useCallback(
      (nextCommand) => {
        queuedCommands.push({
          queueVersion,
          nextCommand,
        });
        return true;
      },
      [queueVersion]
    );

    return (
      <OutfieldAiHarness
        actionRef={actionRef}
        initialBallSnapshot={ballSnapshot}
        initialPlayerStates={playerStates}
        initialPossessionState={possessionState}
        onSnapshot={(nextSnapshot) => {
          latestSnapshot = nextSnapshot;
        }}
        queueBallActionCommand={queueBallActionCommand}
      />
    );
  }

  const result = render(<UnstableQueueHarness />);

  return {
    ...result,
    getSnapshot: () => latestSnapshot,
    queuedCommands,
  };
}

describe("useOutfieldAI", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("moves Team Two carrier out of hold_shape when they have live possession", () => {
    vi.useFakeTimers();

    const { getSnapshot, queueBallActionCommand } = renderOutfieldAi({
      ballSnapshot: {
        mode: "attached",
        position: [6, 1, 73.5],
        possession: {
          teamId: TEAM_IDS.TEAM_TWO,
          playerId: "opponent_one",
        },
        timestampMs: 0,
        velocity: [0, 0, 0],
      },
      playerStates: createScenarioPlayerStates({
        player_one: {
          position: [-12, 0, 48],
          rotation: [0, Math.PI, 0],
        },
        player_two: {
          position: [10, 0, 42],
          rotation: [0, Math.PI, 0],
        },
        opponent_one: {
          position: [6, 0, 73.5],
          rotation: [0, 0.03, 0],
        },
        opponent_two: {
          position: [13, 0, 60],
          rotation: [0, -0.05, 0],
        },
      }),
      possessionState: {
        teamId: TEAM_IDS.TEAM_TWO,
        playerId: "opponent_one",
      },
    });

    act(() => {
      vi.advanceTimersByTime(AI_CONFIG.UPDATE_INTERVAL_MS + 20);
    });

    const snapshot = getSnapshot();
    expect(["carry", "pass", "shoot"]).toContain(snapshot.outfieldAiStates.opponent_one.mode);
    expect(snapshot.playerStates.opponent_one.position).not.toEqual([6, 0, 73.5]);

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    expect(queueBallActionCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "opponent_one",
        type: "shot",
      })
    );
  });

  test("assigns Team Two into press and cover roles when Team One has possession", () => {
    vi.useFakeTimers();

    const { getSnapshot } = renderOutfieldAi({
      ballSnapshot: {
        mode: "attached",
        position: [0, 1, 10],
        possession: {
          teamId: TEAM_IDS.TEAM_ONE,
          playerId: "player_one",
        },
        timestampMs: 0,
        velocity: [0, 0, 0],
      },
      playerStates: createScenarioPlayerStates({
        player_one: {
          position: [0, 0, 10],
          rotation: [0, Math.PI, 0],
        },
        player_two: {
          position: [10, 0, 16],
          rotation: [0, Math.PI, 0],
        },
        opponent_one: {
          position: [1, 0, 9.4],
          rotation: [0, 0, 0],
        },
        opponent_two: {
          position: [-3.2, 0, 8.8],
          rotation: [0, 0, 0],
        },
      }),
      possessionState: {
        teamId: TEAM_IDS.TEAM_ONE,
        playerId: "player_one",
      },
    });

    act(() => {
      vi.advanceTimersByTime(AI_CONFIG.MIN_STATE_DURATION_MS + AI_CONFIG.UPDATE_INTERVAL_MS + 20);
    });

    const snapshot = getSnapshot();
    expect(snapshot.outfieldAiStates.opponent_one).toMatchObject({
      assignment: "primary_press",
      mode: "press",
      phase: "press",
    });
    expect(snapshot.outfieldAiStates.opponent_two).toMatchObject({
      assignment: "secondary_cover",
    });
  });

  test("falls back to possession state when the live ball snapshot is temporarily missing", () => {
    vi.useFakeTimers();

    const { getSnapshot } = renderOutfieldAi({
      ballSnapshot: null,
      playerStates: createScenarioPlayerStates({
        player_one: {
          position: [-12, 0, 48],
          rotation: [0, Math.PI, 0],
        },
        player_two: {
          position: [10, 0, 42],
          rotation: [0, Math.PI, 0],
        },
        opponent_one: {
          position: [6, 0, 73.5],
          rotation: [0, 0.03, 0],
        },
        opponent_two: {
          position: [13, 0, 60],
          rotation: [0, -0.05, 0],
        },
      }),
      possessionState: {
        teamId: TEAM_IDS.TEAM_TWO,
        playerId: "opponent_one",
      },
    });

    act(() => {
      vi.advanceTimersByTime(AI_CONFIG.UPDATE_INTERVAL_MS + 20);
    });

    const snapshot = getSnapshot();
    expect(["carry", "pass", "shoot"]).toContain(snapshot.outfieldAiStates.opponent_one.mode);
    expect(snapshot.playerStates.opponent_one.position).not.toEqual([6, 0, 73.5]);
  });

  test("keeps ticking when the queued action callback identity changes between renders", () => {
    vi.useFakeTimers();

    const { getSnapshot, queuedCommands } = renderOutfieldAiWithUnstableQueue({
      ballSnapshot: {
        mode: "attached",
        position: [6, 1, 73.5],
        possession: {
          teamId: TEAM_IDS.TEAM_TWO,
          playerId: "opponent_one",
        },
        timestampMs: 0,
        velocity: [0, 0, 0],
      },
      playerStates: createScenarioPlayerStates({
        player_one: {
          position: [-12, 0, 48],
          rotation: [0, Math.PI, 0],
        },
        player_two: {
          position: [10, 0, 42],
          rotation: [0, Math.PI, 0],
        },
        opponent_one: {
          position: [6, 0, 73.5],
          rotation: [0, 0.03, 0],
        },
        opponent_two: {
          position: [13, 0, 60],
          rotation: [0, -0.05, 0],
        },
      }),
      possessionState: {
        teamId: TEAM_IDS.TEAM_TWO,
        playerId: "opponent_one",
      },
    });

    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(["carry", "pass", "shoot"]).toContain(getSnapshot().outfieldAiStates.opponent_one.mode);

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    expect(
      queuedCommands.some((entry) => entry.nextCommand?.actorId === "opponent_one")
    ).toBe(true);
  });
});
