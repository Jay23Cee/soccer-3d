import { describe, expect, test } from "vitest";
import {
  FIELD_CONFIG,
  GAME_STATES,
  TEAM_IDS,
} from "../../config/gameConfig";
import { RESTART_TYPES } from "../restarts";
import {
  capturePassSnapshot,
  classifyOutOfBoundsRestart,
  getOffsideDecision,
  shouldEnterHalftime,
} from "./rulesEngine";

const DEFAULT_TEAM_DIRECTIONS = {
  [TEAM_IDS.TEAM_ONE]: -1,
  [TEAM_IDS.TEAM_TWO]: 1,
};

describe("rulesEngine", () => {
  test("classifies sideline exits as throw-ins for the non-touching team", () => {
    const restart = classifyOutOfBoundsRestart(
      {
        position: [74, 1, 18],
        lastTouch: {
          teamId: TEAM_IDS.TEAM_ONE,
          playerId: "player_one",
        },
      },
      DEFAULT_TEAM_DIRECTIONS
    );

    expect(restart).toMatchObject({
      type: RESTART_TYPES.THROW_IN,
      teamId: TEAM_IDS.TEAM_TWO,
    });
    expect(restart.spotPosition[0]).toBeGreaterThan(0);
  });

  test("enters halftime exactly at the midpoint during the first half", () => {
    expect(
      shouldEnterHalftime({
        gameState: GAME_STATES.IN_PLAY,
        currentHalf: 1,
        timeLeft: 60,
        halftimeTriggered: false,
      })
    ).toBe(true);

    expect(
      shouldEnterHalftime({
        gameState: GAME_STATES.HALFTIME,
        currentHalf: 1,
        timeLeft: 60,
        halftimeTriggered: true,
      })
    ).toBe(false);
  });

  test("captures targeted pass metadata from outfield player state", () => {
    const passSnapshot = capturePassSnapshot({
      command: {
        type: "pass",
        teamId: TEAM_IDS.TEAM_ONE,
        actorId: "player_one",
        targetPlayerId: "player_two",
      },
      playerStates: {
        player_one: {
          position: [-4, 0, -8],
        },
        player_two: {
          position: [6, 0, -24],
        },
      },
      teamAttackDirections: DEFAULT_TEAM_DIRECTIONS,
      createdAtMs: 3456,
    });

    expect(passSnapshot).toEqual({
      createdAtMs: 3456,
      teamId: TEAM_IDS.TEAM_ONE,
      opposingTeamId: TEAM_IDS.TEAM_TWO,
      actorId: "player_one",
      targetPlayerId: "player_two",
      attackDirection: -1,
      ballPosition: [-4, 0, -8],
      originPosition: [-4, 0, -8],
      receiverPosition: [6, 0, -24],
    });
  });

  test("calls offside when the receiver is beyond the second-last defender", () => {
    const offsideDecision = getOffsideDecision({
      passSnapshot: {
        teamId: TEAM_IDS.TEAM_ONE,
        opposingTeamId: TEAM_IDS.TEAM_TWO,
        actorId: "player_one",
        targetPlayerId: "player_two",
        attackDirection: -1,
        ballPosition: [-2, 0, -10],
        receiverPosition: [4, 0, -42],
      },
      playerStates: {
        opponent_one: {
          position: [-8, 0, -30],
        },
        opponent_two: {
          position: [10, 0, -28],
        },
      },
      goalkeeperState: {
        teamTwo: {
          position: [0, 0, -72.5],
        },
      },
    });

    expect(offsideDecision).toMatchObject({
      actorId: "player_one",
      attackingTeamId: TEAM_IDS.TEAM_ONE,
      defendingTeamId: TEAM_IDS.TEAM_TWO,
      targetPlayerId: "player_two",
      spotPosition: [4, 0, -42],
    });
  });

  test("clamps offside restart spots and ignores onside receivers", () => {
    const clampedDecision = getOffsideDecision({
      passSnapshot: {
        teamId: TEAM_IDS.TEAM_ONE,
        opposingTeamId: TEAM_IDS.TEAM_TWO,
        actorId: "player_one",
        targetPlayerId: "player_two",
        attackDirection: -1,
        ballPosition: [0, 0, -8],
        receiverPosition: [FIELD_CONFIG.BOUNDARY.X_LIMIT + 14, 0, -FIELD_CONFIG.BOUNDARY.Z_LIMIT - 16],
      },
      playerStates: {
        opponent_one: {
          position: [-8, 0, -28],
        },
        opponent_two: {
          position: [10, 0, -26],
        },
      },
      goalkeeperState: {
        teamTwo: {
          position: [0, 0, -72.5],
        },
      },
    });

    expect(clampedDecision.spotPosition).toEqual([
      FIELD_CONFIG.BOUNDARY.X_LIMIT - 2,
      0,
      -FIELD_CONFIG.BOUNDARY.Z_LIMIT + 6,
    ]);

    expect(
      getOffsideDecision({
        passSnapshot: {
          teamId: TEAM_IDS.TEAM_ONE,
          opposingTeamId: TEAM_IDS.TEAM_TWO,
          actorId: "player_one",
          targetPlayerId: "player_two",
          attackDirection: -1,
          ballPosition: [0, 0, -18],
          receiverPosition: [4, 0, -18.2],
        },
        playerStates: {
          opponent_one: {
            position: [-8, 0, -28],
          },
          opponent_two: {
            position: [10, 0, -26],
          },
        },
        goalkeeperState: {
          teamTwo: {
            position: [0, 0, -72.5],
          },
        },
      })
    ).toBeNull();
  });
});
