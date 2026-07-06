import * as harness from "../../AppTestHarness";

describe("Match Session", () => {
  test("starts match into intro and can skip to in-play controls", () => {
    harness.render(<harness.App />);

    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Press Start" }));

    expect(harness.screen.getByText("Status: Pre-match Intro")).toBeInTheDocument();
    expect(harness.screen.getByRole("button", { name: "Skip Intro" })).toBeInTheDocument();

    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Skip Intro" }));

    expect(harness.screen.getByText("Status: In Play")).toBeInTheDocument();
    expect(harness.screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    expect(harness.screen.getByRole("button", { name: "Reset Ball" })).toBeInTheDocument();
  });

  test("pause button toggles to resume", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Pause" }));
    expect(harness.screen.getByText("Status: Paused")).toBeInTheDocument();
    expect(harness.screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  });

  test("increments score and appends goal event ticker entry", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));

    expect(harness.screen.getByTestId("score-team-one")).toHaveTextContent("1");
    expect(harness.screen.getByTestId("event-ticker")).toHaveTextContent(
      `${harness.PUBLIC_GAME_CONFIG.teams.teamOne.name} goal`
    );
  });

  test("updates shots and saves stats via shot events", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-shot"));
    harness.fireEvent.click(harness.screen.getByTestId("mock-save"));
    harness.fireEvent.click(harness.screen.getByTestId("mock-ball-pop"));

    expect(harness.screen.getByText(/Shots/i)).toHaveTextContent("1 - 0");
    expect(harness.screen.getByText(/Saves/i)).toHaveTextContent("1 - 0");
  });

  test("ignores ball-pop control events for shot stats and momentum", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-ball-pop"));

    expect(harness.screen.getByText(/Shots/i)).toHaveTextContent("0 - 0");
    expect(harness.screen.getByText(/On Target/i)).toHaveTextContent("0 - 0");
    expect(harness.screen.getByText(/Saves/i)).toHaveTextContent("0 - 0");
    expect(harness.screen.getByText("Momentum").nextElementSibling).toHaveClass("momentum-track");
    expect(harness.screen.getByText("Momentum").parentElement.querySelector(".momentum-fill")).toHaveStyle(
      { width: "50%" }
    );
  });

  test("restart match resets score and replay state", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();
    harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Restart Match" }));

    expect(harness.screen.queryByTestId("score-team-one")).not.toBeInTheDocument();
    expect(harness.screen.getByText("Status: Idle")).toBeInTheDocument();
    expect(harness.screen.getByTestId("landing-hero")).toBeInTheDocument();
    expect(harness.screen.queryByTestId("broadcast-scoreboard")).not.toBeInTheDocument();
    expect(document.querySelector(".overlay")).not.toBeInTheDocument();
    expect(harness.screen.queryByTestId("replay-state")).not.toBeInTheDocument();
  });


  test("halftime flips sides, swaps goal ownership, and gives the second-half kickoff to Team Two", () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      harness.setAutoResolveKickoffCommands(false);
      expect(window.__SOCCER_TEST_API__).toBeTruthy();

      const negativeGoalBefore = harness.screen
        .getAllByRole("button")
        .find((button) => button.dataset.goalSide === "negative-z");
      const positiveGoalBefore = harness.screen
        .getAllByRole("button")
        .find((button) => button.dataset.goalSide === "positive-z");

      expect(negativeGoalBefore).toHaveAttribute("data-goal-id", "teamOne");
      expect(positiveGoalBefore).toHaveAttribute("data-goal-id", "teamTwo");

      harness.act(() => {
        harness.vi.advanceTimersByTime((harness.MATCH_DURATION_SECONDS / 2) * 1000);
      });

      expect(harness.screen.getByText("Status: Halftime")).toBeInTheDocument();
      expect(harness.screen.getByText("HALF-TIME")).toBeInTheDocument();
      expect(harness.screen.getByTestId("halftime-overlay")).toBeInTheDocument();
      expect(harness.screen.getByTestId("skip-halftime-button")).toBeDisabled();

      harness.act(() => {
        harness.vi.advanceTimersByTime(300);
      });

      expect(harness.screen.getByTestId("skip-halftime-button")).toBeEnabled();

      harness.act(() => {
        harness.fireEvent.click(harness.screen.getByTestId("skip-halftime-button"));
      });

      expect(harness.screen.getByText("Status: Kickoff")).toBeInTheDocument();
      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"teamId":"teamTwo"');
      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"takerId":"opponent_one"');

      const halftimeSnapshot = window.__SOCCER_TEST_API__.getSnapshot();
      expect(halftimeSnapshot.currentHalf).toBe(2);
      expect(halftimeSnapshot.halftimeState.skipped).toBe(true);
      expect(halftimeSnapshot.teamAttackDirections).toEqual({
        teamOne: 1,
        teamTwo: -1,
      });
      expect(halftimeSnapshot.goalAssignments).toEqual({
        negativeZ: "teamTwo",
        positiveZ: "teamOne",
      });

      expect(harness.getMockPlayer("player_one")).toHaveAttribute(
        "data-position",
        JSON.stringify([-6, 0, -22])
      );
      expect(harness.getMockKeeper("keeper-team-one")).toHaveAttribute(
        "data-position",
        JSON.stringify([0, 0, -72.5])
      );

      const negativeGoalAfter = harness.screen
        .getAllByRole("button")
        .find((button) => button.dataset.goalSide === "negative-z");
      const positiveGoalAfter = harness.screen
        .getAllByRole("button")
        .find((button) => button.dataset.goalSide === "positive-z");

      expect(negativeGoalAfter).toHaveAttribute("data-goal-id", "teamTwo");
      expect(positiveGoalAfter).toHaveAttribute("data-goal-id", "teamOne");
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("staged scenarios restore first-half team state after a halftime side swap", async () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;

      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      expect(window.__SOCCER_TEST_API__).toBeTruthy();

      harness.act(() => {
        window.__SOCCER_TEST_API__.setTimeLeft(60);
        harness.vi.advanceTimersByTime(300);
      });

      expect(harness.screen.getByText("Status: Halftime")).toBeInTheDocument();

      harness.act(() => {
        harness.vi.advanceTimersByTime(300);
      });

      expect(harness.screen.getByTestId("skip-halftime-button")).toBeEnabled();

      harness.act(() => {
        harness.fireEvent.click(harness.screen.getByTestId("skip-halftime-button"));
      });

      expect(window.__SOCCER_TEST_API__.getSnapshot().currentHalf).toBe(2);

      harness.act(() => {
        window.__SOCCER_TEST_API__.stageScenario("teamTwoAttack");
        harness.vi.advanceTimersByTime(61);
      });

      const snapshot = window.__SOCCER_TEST_API__.getSnapshot();
      expect(snapshot.currentHalf).toBe(1);
      expect(snapshot.teamAttackDirections).toEqual({
        teamOne: -1,
        teamTwo: 1,
      });
      expect(snapshot.goalAssignments).toEqual({
        negativeZ: "teamOne",
        positiveZ: "teamTwo",
      });
      expect(snapshot.activePlayerId).toBe("player_one");
      expect(snapshot.possessionState).toBeNull();
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("physical goal-side scoring shows the correct team text after halftime", () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      expect(window.__SOCCER_TEST_API__).toBeTruthy();

      harness.act(() => {
        window.__SOCCER_TEST_API__.setTimeLeft(60);
        harness.vi.advanceTimersByTime(300);
      });

      expect(harness.screen.getByText("Status: Halftime")).toBeInTheDocument();

      harness.act(() => {
        harness.vi.advanceTimersByTime(300);
      });

      expect(harness.screen.getByTestId("skip-halftime-button")).toBeEnabled();

      harness.act(() => {
        harness.fireEvent.click(harness.screen.getByTestId("skip-halftime-button"));
      });

      const snapshot = window.__SOCCER_TEST_API__.getSnapshot();
      expect(snapshot.currentHalf).toBe(2);
      expect(snapshot.goalAssignments.negativeZ).toBe("teamTwo");
      expect(snapshot.gameState).toBe("in_play");

      harness.act(() => {
        window.__SOCCER_TEST_API__.triggerPhysicalGoal("negativeZ");
      });

      expect(harness.screen.getByTestId("score-team-one")).toHaveTextContent("0");
      expect(harness.screen.getByTestId("score-team-two")).toHaveTextContent("1");
      expect(
        harness.screen.getByText(`${harness.PUBLIC_GAME_CONFIG.teams.teamTwo.name.toUpperCase()} GOAL`)
      ).toBeInTheDocument();
      expect(harness.screen.getByTestId("event-ticker")).toHaveTextContent(
        `${harness.PUBLIC_GAME_CONFIG.teams.teamTwo.name} goal`
      );
    } finally {
      harness.vi.useRealTimers();
    }
  });


  test("halftime immediately cancels a live replay and preserves its archived highlight", () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      expect(window.__SOCCER_TEST_API__).toBeTruthy();
      harness.seedReplayBuffer();

      harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
      harness.syncReplayDirector(12_000);

      expect(harness.screen.getByText(/Status: Goal Scored \| Replay/i)).toBeInTheDocument();
      expect(harness.screen.getByTestId("replay-world-label")).toHaveTextContent("REPLAY");

      harness.act(() => {
        window.__SOCCER_TEST_API__.setTimeLeft(60);
      });

      expect(harness.screen.getByText("Status: Halftime")).toBeInTheDocument();
      expect(harness.screen.getByTestId("replay-state")).toHaveTextContent("Replay: idle");

      const halftimeSnapshot = window.__SOCCER_TEST_API__.getSnapshot();
      expect(halftimeSnapshot.halftimeState.active).toBe(true);
      expect(halftimeSnapshot.halftimeState.replayCutoverTriggered).toBe(true);
      expect(halftimeSnapshot.replayState.isPlaying).toBe(false);
      expect(halftimeSnapshot.archivedReplayCount).toBe(1);

      harness.act(() => {
        harness.vi.advanceTimersByTime(300);
      });

      harness.fireEvent.click(harness.screen.getByTestId("skip-halftime-button"));

      const resumedSnapshot = window.__SOCCER_TEST_API__.getSnapshot();
      expect(resumedSnapshot.currentHalf).toBe(2);
      expect(resumedSnapshot.replayState.isPlaying).toBe(false);
      expect(resumedSnapshot.archivedReplayCount).toBe(1);
      expect(resumedSnapshot.lastKickoff?.teamId).toBe("teamTwo");
    } finally {
      harness.vi.useRealTimers();
    }
  });


  test("waits for goal replay to finish before resetting the field", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      harness.seedReplayBuffer();

      const playerOneSpawnPosition = JSON.stringify(harness.PLAYER_PROFILES.player_one.startPosition);
      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Options" }));
      harness.fireEvent.change(harness.screen.getByLabelText("Movement Mapping"), { target: { value: "world" } });
      const preGoalPosition = harness.getMockPlayer("player_one").dataset.position;

      harness.fireEvent.keyDown(window, { key: "ArrowUp" });
      harness.act(() => {
        harness.vi.advanceTimersByTime(96);
      });
      harness.fireEvent.keyUp(window, { key: "ArrowUp" });

      expect(harness.getMockPlayer("player_one").dataset.position).not.toBe(preGoalPosition);

      harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.BALL_RESET_DELAY_MS + 50);
      });

      expect(harness.screen.getByText(/Status: Goal Scored/i)).toBeInTheDocument();
      expect(harness.getMockPlayer("player_one").dataset.position).not.toBe(playerOneSpawnPosition);

      harness.syncReplayDirector(12_000);
      expect(harness.screen.getByText(/Status: Goal Scored \| Replay/i)).toBeInTheDocument();

      harness.syncReplayDirector(13_000);
      expect(harness.screen.getByText("Status: Kickoff")).toBeInTheDocument();
      expect(harness.getMockPlayer("player_one")).toHaveAttribute("data-position", playerOneSpawnPosition);

      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.KICKOFF_CONFIG.POST_GOAL_DELAY_MS);
      });

      expect(harness.screen.getByText("Status: In Play")).toBeInTheDocument();
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("goal replay hands kickoff to the conceding team before live play resumes", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      harness.seedReplayBuffer();
      harness.setAutoResolveKickoffCommands(false);

      harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
      harness.syncReplayDirector(12_000);
      harness.syncReplayDirector(13_000);

      expect(harness.screen.getByText("Status: Kickoff")).toBeInTheDocument();
      expect(harness.getMockPlayer("player_one")).toHaveAttribute(
        "data-position",
        JSON.stringify(harness.PLAYER_PROFILES.player_one.startPosition)
      );

      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.KICKOFF_CONFIG.POST_GOAL_DELAY_MS);
      });

      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"teamId":"teamTwo"');
      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"takerId":"opponent_one"');
      expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(
        /^kickoff-opponent_one-opponent_two-/
      );

      harness.fireEvent.click(harness.screen.getByTestId("resolve-ball-action"));
      expect(harness.screen.getByText("Status: In Play")).toBeInTheDocument();
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("replay start and kickoff clear stale team two cpu automation", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      harness.seedReplayBuffer();
      harness.setAutoResolveKickoffCommands(false);

      harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
      harness.primeCpuAutomationState();
      expect(harness.screen.getByTestId("ball-action-command")).toHaveTextContent("cpu-shot-opponent_one-seeded");

      harness.syncReplayDirector(12_000);
      expect(harness.screen.getByText(/Status: Goal Scored \| Replay/i)).toBeInTheDocument();
      expect(harness.screen.getByTestId("ball-action-command")).toHaveTextContent("");
      expect(harness.getLatestOutfieldAiProps().teamAttackMemoryRef.current.teamTwo.actionLocks).toEqual({});

      harness.primeCpuAutomationState();
      expect(harness.screen.getByTestId("ball-action-command")).toHaveTextContent("cpu-shot-opponent_one-seeded");

      harness.syncReplayDirector(13_000);
      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.KICKOFF_CONFIG.POST_GOAL_DELAY_MS);
      });

      expect(harness.screen.getByText("Status: Kickoff")).toBeInTheDocument();
      expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(/^kickoff-/);
      expect(harness.getLatestOutfieldAiProps().teamAttackMemoryRef.current.teamTwo.actionLocks).toEqual({});
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("skipping a goal replay still triggers the field reset", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      harness.seedReplayBuffer();

      harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
      harness.syncReplayDirector(12_000);
      expect(harness.screen.getByText(/Status: Goal Scored \| Replay/i)).toBeInTheDocument();
      expect(harness.screen.getByTestId("skip-replay-button")).toHaveTextContent("Skip Replay (R)");

      harness.fireEvent.click(harness.screen.getByTestId("skip-replay-button"));

      expect(harness.screen.getByText("Status: Kickoff")).toBeInTheDocument();

      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.KICKOFF_CONFIG.POST_GOAL_DELAY_MS);
      });

      expect(harness.screen.getByText("Status: In Play")).toBeInTheDocument();
    } finally {
      harness.vi.useRealTimers();
    }
  });
});

