import * as harness from "../../AppTestHarness";

describe("Player Controls", () => {
  test("queues and clears a tackle command with the F hotkey", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-opponent-possession"));
    harness.fireEvent.keyDown(window, { key: "f" });

    expect(harness.screen.getByTestId("tackle-command").textContent).toMatch(/^tackle-player_one-/);

    harness.fireEvent.click(harness.screen.getByTestId("resolve-tackle"));
    expect(harness.screen.getByTestId("tackle-command")).toHaveTextContent("");
  });

  test("requires focus to leave editable controls before the F tackle hotkey can queue", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-opponent-possession"));

    const optionsButton = harness.screen.getByRole("button", { name: "Options" });
    harness.fireEvent.click(optionsButton);

    const aiPaceSlider = harness.screen.getByLabelText("AI Pace");
    aiPaceSlider.focus();
    expect(aiPaceSlider).toHaveFocus();

    harness.fireEvent.keyDown(window, { key: "f" });
    expect(harness.screen.getByTestId("tackle-command")).toHaveTextContent("");

    harness.fireEvent.blur(aiPaceSlider);
    optionsButton.focus();
    expect(optionsButton).toHaveFocus();

    harness.fireEvent.keyDown(window, { key: "f" });
    expect(harness.screen.getByTestId("tackle-command").textContent).toMatch(/^tackle-player_one-/);

    harness.fireEvent.click(harness.screen.getByTestId("resolve-tackle"));
    expect(harness.screen.getByTestId("tackle-command")).toHaveTextContent("");
  });


  test("keeps the active Team One player in track animation when not sprinting or charging", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    expect(harness.getMockPlayer("player_one")).toHaveAttribute("data-animation-state", "track");
  });

  test("restart clears pending team two cpu commands and attack memory", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.primeCpuAutomationState();
    expect(harness.screen.getByTestId("ball-action-command")).toHaveTextContent("cpu-shot-opponent_one-seeded");

    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Restart Match" }));

    expect(harness.screen.queryByTestId("ball-action-command")).not.toBeInTheDocument();
    expect(harness.screen.getByText("Status: Idle")).toBeInTheDocument();
    expect(harness.getLatestOutfieldAiProps().teamAttackMemoryRef.current.teamTwo).toMatchObject({
      possessionStartMs: null,
      ballZone: "midfield",
      actionLocks: {},
    });
  });

  test("allows manual Tab switching when Team One has no possession", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player One");
    harness.fireEvent.keyDown(window, { key: "Tab" });
    expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player Two");
  });

  test("blocks manual Tab switching while Team One has possession", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-possession"));
    harness.fireEvent.keyDown(window, { key: "Tab" });
    expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player One");
  });

  test("auto-switches to the current Team One possessor", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-possession-player-two"));
    expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player Two");
  });

  test("keeps outfield control when the Team One keeper gains possession", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-possession-player-two"));
    expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player Two");

    harness.fireEvent.click(harness.screen.getByTestId("mock-keeper-possession"));
    expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player Two");
  });

  test("repairs an invalid keeper active player back to a Team One outfielder", async () => {
    window.__SOCCER_E2E__ = true;

    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    await harness.waitFor(() => {
      expect(window.__SOCCER_TEST_API__).toBeTruthy();
    });

    harness.act(() => {
      window.__SOCCER_TEST_API__.setActivePlayerId("keeper-team-one");
    });

    harness.fireEvent.click(harness.screen.getByTestId("mock-keeper-possession"));

    await harness.waitFor(() => {
      expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player One");
    });
  });

  test("manual Tab switching selects the best Team One defender in a staged defensive scenario", async () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;

      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      expect(window.__SOCCER_TEST_API__).toBeTruthy();

      harness.act(() => {
        window.__SOCCER_TEST_API__.stageScenario("teamTwoTackle");
        harness.vi.advanceTimersByTime(61);
        window.__SOCCER_TEST_API__.setActivePlayerId("player_two");
      });

      harness.fireEvent.click(harness.screen.getByTestId("mock-snapshot"));
      expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player Two");

      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.PLAYER_SWITCH_CONFIG.COOLDOWN_MS + 10);
      });

      harness.fireEvent.keyDown(window, { key: "Tab" });
      expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player One");
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("S pass transfers control after the ball action resolves", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-possession"));
    harness.fireEvent.keyDown(window, { key: "s" });

    expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(
      /^pass-player_one-player_two-/
    );
    harness.fireEvent.click(harness.screen.getByTestId("resolve-ball-action"));
    expect(harness.screen.getByTestId("active-player-label")).toHaveTextContent("Player Two");
  });

  test("C queues a lofted clear for the active Team One carrier", () => {
    harness.render(<harness.App />);
    harness.startAndSkipIntro();

    harness.fireEvent.click(harness.screen.getByTestId("mock-possession"));
    harness.fireEvent.keyDown(window, { key: "c" });

    expect(harness.screen.getByTestId("ball-action-command").textContent).toMatch(/^lob-clear-player_one-/);
  });


});

