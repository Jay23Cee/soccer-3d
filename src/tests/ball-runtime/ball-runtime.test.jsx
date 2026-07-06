import * as harness from "../../AppTestHarness";

describe("Ball Runtime", () => {
  test("keeper possession stages a two-second keeper punt reset before launching", async () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();

      harness.fireEvent.click(harness.screen.getByTestId("mock-keeper-possession"));
      await harness.act(async () => {});
      expect(harness.screen.getByText(/Status: Restart/i)).toBeInTheDocument();

      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.GOALKEEPER_CONFIG.RESTART_HOLD_MS + 40);
      });

      expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(
        /^keeper_punt-keeper-team-one-/
      );

      harness.fireEvent.click(harness.screen.getByTestId("resolve-ball-action"));
      expect(harness.screen.getByText("Status: In Play")).toBeInTheDocument();
      expect(harness.screen.getByTestId("event-ticker")).toHaveTextContent(
        `${harness.PUBLIC_GAME_CONFIG.teams.teamOne.name} keeper punt`
      );
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("sideline exits stage a throw-in restart for the non-touching team", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();

      harness.fireEvent.click(harness.screen.getByTestId("mock-out-throw-in"));
      expect(harness.screen.getByText("Status: Restart")).toBeInTheDocument();

      harness.act(() => {
        harness.vi.advanceTimersByTime(321);
      });

      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"type":"throw_in"');
      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"teamId":"teamTwo"');
      expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(
        /^throw_in-opponent_two-opponent_one-/
      );

      harness.fireEvent.click(harness.screen.getByTestId("resolve-ball-action"));
      expect(harness.screen.getByText("Status: In Play")).toBeInTheDocument();
      expect(harness.screen.getByTestId("event-ticker")).toHaveTextContent(
        `${harness.PUBLIC_GAME_CONFIG.teams.teamTwo.name} throw-in`
      );
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("goal-line exits stage a goal kick for the defending team", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();

      harness.fireEvent.click(harness.screen.getByTestId("mock-out-goal-kick"));

      harness.act(() => {
        harness.vi.advanceTimersByTime(321);
      });

      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"type":"goal_kick"');
      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"teamId":"teamOne"');
      expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(
        /^goal_kick-player_one-player_two-/
      );
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("goal-line exits stage a corner for the attacking team when defenders touch last", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();

      harness.fireEvent.click(harness.screen.getByTestId("mock-out-corner"));

      harness.act(() => {
        harness.vi.advanceTimersByTime(321);
      });

      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"type":"corner_kick"');
      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"teamId":"teamOne"');
      expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(
        /^corner_kick-player_one-player_two-/
      );
    } finally {
      harness.vi.useRealTimers();
    }
  });


  test("targeted offside passes stage an offside free kick for the defending team", () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      expect(window.__SOCCER_TEST_API__).toBeTruthy();

      harness.act(() => {
        window.__SOCCER_TEST_API__.stageScenario("teamOneOffsidePass");
        harness.vi.advanceTimersByTime(61);
      });

      harness.fireEvent.click(harness.screen.getByTestId("mock-possession"));

      const prePassSnapshot = window.__SOCCER_TEST_API__.getSnapshot();
      expect(prePassSnapshot.activePlayerId).toBe("player_one");
      expect(prePassSnapshot.possessionState).toEqual({
        teamId: "teamOne",
        playerId: "player_one",
      });

      harness.act(() => {
        window.__SOCCER_TEST_API__.triggerPlayerPass();
      });

      expect(harness.screen.getByText("Status: Restart")).toBeInTheDocument();
      expect(harness.screen.getByText("OFFSIDE")).toBeInTheDocument();
      expect(harness.screen.getByTestId("ball-action-command")).toHaveTextContent("");

      const stagedOffsideSnapshot = window.__SOCCER_TEST_API__.getSnapshot();
      expect(stagedOffsideSnapshot.pendingBallAction).toBeNull();
      expect(stagedOffsideSnapshot.pendingRestart).toMatchObject({
        type: "offside_free_kick",
        teamId: "teamTwo",
        status: "staged",
      });
      expect(
        stagedOffsideSnapshot.eventTimeline.some(
          (event) => event.type === "offside" && event.teamId === "teamTwo"
        )
      ).toBe(true);

      harness.act(() => {
        harness.vi.advanceTimersByTime(321);
      });

      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"type":"offside_free_kick"');
      expect(harness.screen.getByTestId("kickoff-setup")).toHaveTextContent('"teamId":"teamTwo"');
    } finally {
      harness.vi.useRealTimers();
    }
  });


});

