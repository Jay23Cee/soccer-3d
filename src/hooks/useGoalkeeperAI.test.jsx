import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { GAME_STATES, TEAM_IDS } from "../config/gameConfig";
import useGoalkeeperAI from "./useGoalkeeperAI";

function createKeeperState(teamId, playerId) {
  return {
    teamId,
    playerId,
    mode: "idle",
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    saveRequested: false,
    distributionRequested: false,
    distributeImpulse: null,
  };
}

function GoalkeeperAiHarness({
  onBallActionCommandChange,
  onGoalkeeperStateChange,
  ...hookProps
}) {
  const [goalkeeperState, setGoalkeeperState] = React.useState(() => ({
    [TEAM_IDS.TEAM_ONE]: createKeeperState(TEAM_IDS.TEAM_ONE, "keeper-team-one"),
    [TEAM_IDS.TEAM_TWO]: createKeeperState(TEAM_IDS.TEAM_TWO, "keeper-team-two"),
  }));
  const [ballActionCommand, setBallActionCommand] = React.useState(null);

  React.useEffect(() => {
    onBallActionCommandChange(ballActionCommand);
  }, [ballActionCommand, onBallActionCommandChange]);

  React.useEffect(() => {
    onGoalkeeperStateChange(goalkeeperState);
  }, [goalkeeperState, onGoalkeeperStateChange]);

  useGoalkeeperAI({
    ...hookProps,
    setGoalkeeperState,
    setBallActionCommand,
  });

  return null;
}

function renderGoalkeeperAi(overrides = {}) {
  let nowValue = 0;
  let latestBallActionCommand = null;
  let latestGoalkeeperState = null;

  const updateGoalkeeperController = vi.fn(({ keeperState }) => ({
    ...keeperState,
    distributionRequested: keeperState.teamId === TEAM_IDS.TEAM_ONE,
    distributeImpulse: keeperState.teamId === TEAM_IDS.TEAM_ONE ? [0, 0, 1] : null,
  }));

  const result = render(
    <GoalkeeperAiHarness
      enabled
      aiPaceMultiplier={1}
      ballSnapshot={{
        position: [0, 1.1, 0],
        velocity: [0, 0, 0],
        mode: "loose",
        possession: null,
      }}
      currentHalf={1}
      difficulty="normal"
      gameState={GAME_STATES.IN_PLAY}
      goalkeeperConfig={{ UPDATE_INTERVAL_MS: 100 }}
      goalkeeperLastUpdateAtRef={{ current: 0 }}
      nowMs={() => {
        nowValue += 100;
        return nowValue;
      }}
      onBallActionCommandChange={(nextBallActionCommand) => {
        latestBallActionCommand = nextBallActionCommand;
      }}
      onGoalkeeperStateChange={(nextGoalkeeperState) => {
        latestGoalkeeperState = nextGoalkeeperState;
      }}
      pendingRestart={null}
      protectedPossessionTeamId={null}
      teamAttackDirections={{
        [TEAM_IDS.TEAM_ONE]: -1,
        [TEAM_IDS.TEAM_TWO]: 1,
      }}
      updateGoalkeeperController={updateGoalkeeperController}
      {...overrides}
    />
  );

  return {
    ...result,
    getLatestBallActionCommand: () => latestBallActionCommand,
    getLatestGoalkeeperState: () => latestGoalkeeperState,
    updateGoalkeeperController,
  };
}

describe("useGoalkeeperAI", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("does not queue a keeper distribution command during halftime", () => {
    vi.useFakeTimers();

    const { getLatestBallActionCommand, updateGoalkeeperController } = renderGoalkeeperAi({
      gameState: GAME_STATES.HALFTIME,
    });

    act(() => {
      vi.advanceTimersByTime(120);
    });

    expect(updateGoalkeeperController).toHaveBeenCalled();
    expect(getLatestBallActionCommand()).toBeNull();
  });

  test("does not queue a keeper distribution command while a restart is staged", () => {
    vi.useFakeTimers();

    const { getLatestBallActionCommand, updateGoalkeeperController } = renderGoalkeeperAi({
      pendingRestart: {
        id: "restart-1",
        type: "goal_kick",
        teamId: TEAM_IDS.TEAM_ONE,
        status: "staged",
      },
    });

    act(() => {
      vi.advanceTimersByTime(120);
    });

    expect(updateGoalkeeperController).toHaveBeenCalled();
    expect(getLatestBallActionCommand()).toBeNull();
  });

  test("aims keeper clear commands using the current team attack direction", () => {
    vi.useFakeTimers();

    const { getLatestBallActionCommand, getLatestGoalkeeperState } = renderGoalkeeperAi({
      currentHalf: 2,
      teamAttackDirections: {
        [TEAM_IDS.TEAM_ONE]: 1,
        [TEAM_IDS.TEAM_TWO]: -1,
      },
    });

    act(() => {
      vi.advanceTimersByTime(120);
    });

    expect(getLatestGoalkeeperState()).toBeTruthy();
    expect(getLatestBallActionCommand()).toMatchObject({
      actorId: "keeper-team-one",
      teamId: TEAM_IDS.TEAM_ONE,
      type: "clear",
      targetPosition: [0, 0, 18],
    });
    expect(getLatestBallActionCommand().id).toMatch(/^keeper-save-teamOne-h2-/);
  });
});
