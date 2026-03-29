import * as harness from "../../AppTestHarness";

describe("Camera", () => {
  test("supports camera hotkeys for cycle and direct slot jump", () => {
    harness.render(<harness.App />);

    harness.openMatchSetup();
    const povSelect = harness.screen.getByLabelText("Camera POV");
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.BROADCAST_WIDE);

    harness.fireEvent.keyDown(window, { key: "e" });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.PLAYER_CHASE);

    harness.fireEvent.keyDown(window, { key: "q" });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.BROADCAST_WIDE);

    harness.fireEvent.keyDown(window, { key: "4" });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.ATTACKING_THIRD);

    harness.fireEvent.keyDown(window, { key: "6" });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
  });

  test("disables Camera POV select while replay is playing", async () => {
    harness.setReplayStateOverride({
      mode: "playing",
      isPlaying: true,
      canSkip: true,
      eventType: "goal",
      eventId: "evt-replay",
      currentPlaybackIndex: 3,
      totalPlaybackFrames: 18,
    });

    harness.render(<harness.App />);

    await harness.waitFor(() => {
      expect(harness.screen.getByText(/Status: Idle \| Replay/i)).toBeInTheDocument();
    });

    harness.openMatchSetup();
    const povSelect = harness.screen.getByLabelText("Camera POV");
    await harness.waitFor(() => {
      expect(povSelect).toBeDisabled();
      expect(harness.getLatestCameraDirectorProps()?.mode).toBe(harness.CAMERA_CONFIG.MODES.REPLAY);
    });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.BROADCAST_WIDE);
  });

  test("ignores camera hotkeys while replay is playing", async () => {
    harness.setReplayStateOverride({
      mode: "playing",
      isPlaying: true,
      canSkip: true,
      eventType: "goal",
      eventId: "evt-replay",
      currentPlaybackIndex: 3,
      totalPlaybackFrames: 18,
    });

    harness.render(<harness.App />);

    await harness.waitFor(() => {
      expect(harness.screen.getByText(/Status: Idle \| Replay/i)).toBeInTheDocument();
    });

    harness.openMatchSetup();
    const povSelect = harness.screen.getByLabelText("Camera POV");
    await harness.waitFor(() => {
      expect(povSelect).toBeDisabled();
      expect(harness.getLatestCameraDirectorProps()?.mode).toBe(harness.CAMERA_CONFIG.MODES.REPLAY);
    });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.BROADCAST_WIDE);

    harness.fireEvent.keyDown(window, { key: "e" });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.BROADCAST_WIDE);

    harness.fireEvent.keyDown(window, { key: "4" });
    expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.BROADCAST_WIDE);
    expect(harness.getLatestCameraDirectorProps()?.mode).toBe(harness.CAMERA_CONFIG.MODES.REPLAY);
  });


  test("forces replay camera mode and restores the saved POV after replay ends", () => {
    harness.vi.useFakeTimers();

    try {
      harness.render(<harness.App />);
      harness.startAndSkipIntro();

      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Options" }));
      const povSelect = harness.screen.getByLabelText("Camera POV");
      harness.fireEvent.change(povSelect, { target: { value: harness.CAMERA_CONFIG.MODES.FREE_ROAM } });

      expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
      expect(harness.getLatestCameraDirectorProps()?.mode).toBe(harness.CAMERA_CONFIG.MODES.FREE_ROAM);

      harness.seedReplayBuffer();
      harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
      harness.syncReplayDirector(12_000);

      expect(harness.screen.getByTestId("replay-world-label")).toHaveTextContent("REPLAY");
      expect(povSelect).toBeDisabled();
      expect(harness.getLatestCameraDirectorProps()?.mode).toBe(harness.CAMERA_CONFIG.MODES.REPLAY);
      expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);

      harness.syncReplayDirector(13_000);

      expect(harness.screen.getByText(/Status: (Kickoff|In Play)/i)).toBeInTheDocument();
      expect(povSelect).toBeEnabled();
      expect(harness.getLatestCameraDirectorProps()?.mode).toBe(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
      expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
    } finally {
      harness.vi.useRealTimers();
    }
  });


  test("full time shows the end card, keeps the backup scoreboard visible, and locks camera controls", () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      expect(window.__SOCCER_TEST_API__).toBeTruthy();

      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Options" }));
      const povSelect = harness.screen.getByLabelText("Camera POV");
      harness.fireEvent.change(povSelect, { target: { value: harness.CAMERA_CONFIG.MODES.FREE_ROAM } });

      harness.act(() => {
        window.__SOCCER_TEST_API__.setTimeLeft(1);
        harness.vi.advanceTimersByTime(1000);
      });

      expect(harness.screen.getByText("Status: Match Ended")).toBeInTheDocument();
      const fullTimePresentation = harness.screen.getByTestId("full-time-presentation");
      const fullTimeCard = harness.screen.getByTestId("full-time-end-card");
      expect(fullTimePresentation).toBeInTheDocument();
      expect(fullTimeCard).toBeInTheDocument();
      expect(fullTimeCard).toHaveAttribute("data-layout", "screen-modal");
      expect(harness.screen.getByTestId("canvas")).not.toContainElement(fullTimeCard);
      expect(harness.screen.getByTestId("full-time-team-one-score")).toHaveTextContent("0");
      expect(harness.screen.getByTestId("full-time-team-two-score")).toHaveTextContent("0");
      expect(harness.screen.getByTestId("full-time-team-one-flag")).toBeInTheDocument();
      expect(harness.screen.getByTestId("full-time-team-two-flag")).toBeInTheDocument();
      expect(harness.screen.queryByTestId("watch-highlights-button")).not.toBeInTheDocument();
      expect(harness.screen.getByTestId("broadcast-scoreboard")).toHaveAttribute(
        "data-presentation-mode",
        "backup"
      );
      expect(harness.screen.getByTestId("broadcast-team-one-flag")).toBeInTheDocument();
      expect(harness.screen.getByTestId("broadcast-team-two-flag")).toBeInTheDocument();
      expect(povSelect).toBeDisabled();
      harness.fireEvent.keyDown(window, { key: "q" });
      expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
      expect(harness.getLatestCameraDirectorProps().mode).toBe(harness.CAMERA_CONFIG.MODES.END_ORBIT);
      expect(harness.getLatestOrbitControlsProps().enabled).toBe(false);
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("full time can launch archived goal highlights and returns to the end card after playback", async () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      harness.seedReplayBuffer();

      harness.fireEvent.click(harness.screen.getByTestId("goal-teamOne"));
      harness.syncReplayDirector(12_000);
      expect(harness.screen.getByTestId("replay-world-label")).toHaveTextContent("REPLAY");

      harness.fireEvent.keyDown(window, { key: "r" });
      harness.syncReplayDirector(12_001);

      harness.act(() => {
        harness.vi.advanceTimersByTime(harness.KICKOFF_CONFIG.POST_GOAL_DELAY_MS);
      });

      harness.act(() => {
        window.__SOCCER_TEST_API__.setTimeLeft(1);
        harness.vi.advanceTimersByTime(1000);
      });

      expect(harness.screen.getByTestId("watch-highlights-button")).toBeInTheDocument();

      harness.fireEvent.click(harness.screen.getByTestId("watch-highlights-button"));

      expect(harness.screen.queryByTestId("full-time-end-card")).not.toBeInTheDocument();
      expect(harness.screen.getByTestId("replay-world-label")).toHaveTextContent("REPLAY");
      expect(harness.screen.getByText("Goal 1 / 1")).toBeInTheDocument();

      harness.syncReplayDirector(30_000);

      expect(harness.screen.getByTestId("full-time-end-card")).toBeInTheDocument();
    } finally {
      harness.vi.useRealTimers();
    }
  });

  test("preserves the selected live POV through full time and restores it after restart", () => {
    harness.vi.useFakeTimers();

    try {
      window.__SOCCER_E2E__ = true;
      harness.render(<harness.App />);
      harness.startAndSkipIntro();
      expect(window.__SOCCER_TEST_API__).toBeTruthy();

      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Options" }));
      const povSelect = harness.screen.getByLabelText("Camera POV");
      harness.fireEvent.change(povSelect, { target: { value: harness.CAMERA_CONFIG.MODES.FREE_ROAM } });
      expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);

      harness.act(() => {
        window.__SOCCER_TEST_API__.setTimeLeft(1);
        harness.vi.advanceTimersByTime(1000);
      });

      expect(povSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
      expect(povSelect).toBeDisabled();
      expect(harness.getLatestCameraDirectorProps().mode).toBe(harness.CAMERA_CONFIG.MODES.END_ORBIT);

      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Restart Match" }));
      expect(harness.screen.getByText("Status: Idle")).toBeInTheDocument();
      expect(harness.screen.getByTestId("landing-hero")).toBeInTheDocument();
      expect(harness.getLatestCameraDirectorProps().mode).toBe(harness.CAMERA_CONFIG.MODES.LANDING_HERO);

      harness.openMatchSetup();
      const restartPovSelect = harness.screen.getByLabelText("Camera POV");
      expect(restartPovSelect).toHaveValue(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
      expect(restartPovSelect).toBeEnabled();
      expect(harness.getLatestCameraDirectorProps().mode).toBe(harness.CAMERA_CONFIG.MODES.LANDING_HERO);

      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Start Match" }));
      expect(harness.screen.getByText("Status: Pre-match Intro")).toBeInTheDocument();
      expect(harness.getLatestCameraDirectorProps().mode).toBe(harness.CAMERA_CONFIG.MODES.FREE_ROAM);

      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Skip Intro" }));
      expect(harness.screen.getByText("Status: In Play")).toBeInTheDocument();
      harness.fireEvent.click(harness.screen.getByRole("button", { name: "Options" }));
      expect(harness.screen.getByLabelText("Camera POV")).toBeEnabled();
      expect(harness.getLatestCameraDirectorProps().mode).toBe(harness.CAMERA_CONFIG.MODES.FREE_ROAM);
      expect(harness.getLatestOrbitControlsProps().enabled).toBe(true);
    } finally {
      harness.vi.useRealTimers();
    }
  });


});

