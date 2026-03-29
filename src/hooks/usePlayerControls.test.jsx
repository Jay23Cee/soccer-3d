import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { CAMERA_CONFIG, TEAM_IDS } from "../config/gameConfig";
import { MOVEMENT_MAPPING_MODES } from "../input/movementMapping";
import {
  CAMERA_POV_OPTIONS,
  createInitialPlayerStates,
  createShotMeterState,
  getPlayerProfile,
  INITIAL_TEAM_ATTACK_DIRECTIONS,
  isEditableElement,
} from "../app/appHelpers";
import usePlayerControls from "./usePlayerControls";

function PlayerControlsHarness({
  actionRef,
  initialPossessionState,
  onSnapshot,
  playerControlsEnabled = true,
  queueBallActionCommand = () => true,
  selectBestTeamOneDefender = () => "player_two",
}) {
  const [activePlayerId, setActivePlayerId] = React.useState("player_one");
  const [ballActionCommand, setBallActionCommand] = React.useState(null);
  const [cameraPovMode, setCameraPovMode] = React.useState(CAMERA_CONFIG.MODES.BROADCAST_WIDE);
  const [isSprintHeld, setIsSprintHeld] = React.useState(false);
  const [playerStates, setPlayerStates] = React.useState(() =>
    createInitialPlayerStates(INITIAL_TEAM_ATTACK_DIRECTIONS)
  );
  const [possessionState, setPossessionState] = React.useState(initialPossessionState);
  const [shotMeterState, setShotMeterState] = React.useState(() =>
    createShotMeterState({
      canShoot: true,
      chargeRatio: 0.5,
      isCharging: true,
    })
  );
  const [tackleCommand, setTackleCommand] = React.useState(null);
  const cameraTelemetryRef = React.useRef({
    position: [0, 40, 80],
    target: [0, 0, 0],
  });
  const lastPlayerSwitchAtRef = React.useRef(0);
  const lobClearCooldownUntilRef = React.useRef(0);
  const passCooldownUntilRef = React.useRef(0);
  const pendingControlTransferRef = React.useRef(null);
  const playerInputRef = React.useRef({
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
  });
  const queueBallActionCommandRef = React.useRef((nextCommand) =>
    queueBallActionCommand(nextCommand)
  );
  const tackleCooldownUntilRef = React.useRef(0);

  const api = usePlayerControls({
    activePlayerId,
    cameraPovMode,
    cameraPovOptions: CAMERA_POV_OPTIONS,
    cameraSelectionLocked: false,
    cameraTelemetryRef,
    getNextTeamOnePlayerId: (currentPlayerId) =>
      currentPlayerId === "player_one" ? "player_two" : "player_one",
    getPlayerProfile,
    handleSkipReplay: vi.fn(),
    halftimeCanSkip: false,
    isEditableElement,
    isSprintHeld,
    lastPlayerSwitchAtRef,
    lobClearCooldownUntilRef,
    mapMovementMode: MOVEMENT_MAPPING_MODES.WORLD,
    nowMs: () => 1000,
    passCooldownUntilRef,
    pendingControlTransferRef,
    playerBounds: {
      x: 45,
      z: 70,
    },
    playerControlsEnabled,
    playerInputRef,
    playerStates,
    possessionState,
    queueBallActionCommandRef,
    replayCanSkip: false,
    selectBestTeamOneDefender,
    setActivePlayerId,
    setBallActionCommand,
    setCameraPovMode,
    setIsSprintHeld,
    setPlayerStates,
    setShotMeterState,
    setTackleCommand,
    skipHalftime: vi.fn(),
    tackleCooldownUntilRef,
    tackleCommand,
  });

  React.useEffect(() => {
    queueBallActionCommandRef.current = (nextCommand) => queueBallActionCommand(nextCommand);
  }, [queueBallActionCommand]);

  React.useEffect(() => {
    actionRef.current = {
      ...api,
      setPossessionState,
    };
  }, [actionRef, api]);

  React.useEffect(() => {
    onSnapshot({
      activePlayerId,
      ballActionCommand,
      isSprintHeld,
      playerStates,
      possessionState,
      shotMeterState,
      tackleCommand,
    });
  }, [
    activePlayerId,
    ballActionCommand,
    isSprintHeld,
    onSnapshot,
    playerStates,
    possessionState,
    shotMeterState,
    tackleCommand,
  ]);

  return <input aria-label="editable-control" />;
}

function renderPlayerControls(overrides = {}) {
  let latestSnapshot = null;
  const actionRef = {
    current: null,
  };
  const queueBallActionCommand = vi.fn(() => true);
  const selectBestTeamOneDefender = vi.fn(() => "player_two");

  const result = render(
    <PlayerControlsHarness
      actionRef={actionRef}
      initialPossessionState={overrides.initialPossessionState || null}
      onSnapshot={(nextSnapshot) => {
        latestSnapshot = nextSnapshot;
      }}
      playerControlsEnabled={overrides.playerControlsEnabled}
      queueBallActionCommand={overrides.queueBallActionCommand || queueBallActionCommand}
      selectBestTeamOneDefender={overrides.selectBestTeamOneDefender || selectBestTeamOneDefender}
    />
  );

  return {
    ...result,
    actionRef,
    getSnapshot: () => latestSnapshot,
    queueBallActionCommand,
    selectBestTeamOneDefender,
  };
}

describe("usePlayerControls", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("Tab switches to the best Team One defender when Team One does not have possession", () => {
    const { getSnapshot, selectBestTeamOneDefender } = renderPlayerControls({
      initialPossessionState: {
        playerId: "opponent_one",
        teamId: TEAM_IDS.TEAM_TWO,
      },
    });

    act(() => {
      fireEvent.keyDown(window, {
        key: "Tab",
      });
    });

    expect(selectBestTeamOneDefender).toHaveBeenCalledWith("player_one");
    expect(getSnapshot().activePlayerId).toBe("player_two");
  });

  test("editable focus blocks the F tackle hotkey until focus leaves the control", () => {
    const { getSnapshot } = renderPlayerControls({
      initialPossessionState: {
        playerId: "opponent_one",
        teamId: TEAM_IDS.TEAM_TWO,
      },
    });
    const input = screen.getByLabelText("editable-control");

    act(() => {
      input.focus();
      fireEvent.keyDown(window, {
        key: "f",
      });
    });

    expect(getSnapshot().tackleCommand).toBeNull();

    act(() => {
      input.blur();
      fireEvent.keyDown(window, {
        key: "f",
      });
    });

    expect(getSnapshot().tackleCommand).toMatchObject({
      actorId: "player_one",
      carrierId: "opponent_one",
    });
  });

  test("movement tick updates the controlled player position and sprint stamina drain", () => {
    vi.useFakeTimers();

    const { getSnapshot } = renderPlayerControls({
      initialPossessionState: {
        playerId: "player_one",
        teamId: TEAM_IDS.TEAM_ONE,
      },
    });
    const initialState = getSnapshot().playerStates.player_one;

    act(() => {
      fireEvent.keyDown(window, {
        key: "a",
      });
    });

    act(() => {
      fireEvent.keyDown(window, {
        key: "ArrowUp",
      });
    });

    act(() => {
      vi.advanceTimersByTime(48);
    });

    const nextState = getSnapshot().playerStates.player_one;
    expect(nextState.position).not.toEqual(initialState.position);
    expect(nextState.stamina).toBeLessThan(initialState.stamina);
    expect(getSnapshot().isSprintHeld).toBe(true);
  });

  test("pass hotkey respects the queued-command cooldown and does not enqueue twice", () => {
    const queueBallActionCommand = vi.fn(() => true);

    renderPlayerControls({
      initialPossessionState: {
        playerId: "player_one",
        teamId: TEAM_IDS.TEAM_ONE,
      },
      queueBallActionCommand,
    });

    act(() => {
      fireEvent.keyDown(window, {
        key: "s",
      });
      fireEvent.keyDown(window, {
        key: "s",
      });
    });

    expect(queueBallActionCommand).toHaveBeenCalledTimes(1);
    expect(queueBallActionCommand.mock.calls[0][0]).toMatchObject({
      actorId: "player_one",
      targetPlayerId: "player_two",
      type: "pass",
    });
  });
});
