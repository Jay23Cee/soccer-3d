import * as harness from "../../AppTestHarness";

describe("harness.App Flow", () => {
  test("renders the configured title harness.screen by default", () => {
    harness.render(<harness.App />);

    const landingHero = harness.screen.getByTestId("landing-hero");

    expect(
      harness.within(landingHero).getByRole("heading", { name: harness.PUBLIC_GAME_CONFIG.app.title })
    ).toBeInTheDocument();
    expect(harness.within(landingHero).getByText("Status: Idle")).toBeInTheDocument();
    expect(harness.within(landingHero).getByRole("button", { name: "Press Start" })).toBeInTheDocument();
    expect(harness.within(landingHero).getByRole("button", { name: "Match Setup" })).toBeInTheDocument();
    expect(harness.screen.queryByTestId("broadcast-scoreboard")).not.toBeInTheDocument();
    expect(document.querySelector(".overlay")).not.toBeInTheDocument();
    expect(harness.screen.queryByText("Match Story")).not.toBeInTheDocument();
    expect(harness.screen.queryByTestId("replay-state")).not.toBeInTheDocument();
    expect(harness.screen.getAllByTestId("soccer-player")).toHaveLength(4);
    expect(harness.screen.getAllByTestId("soccer-keeper")).toHaveLength(2);
    expect(harness.getLatestCameraDirectorProps().mode).toBe(harness.CAMERA_CONFIG.MODES.LANDING_HERO);
  });

  test("opens the dedicated landing setup menu with persistent back and start actions", () => {
    harness.render(<harness.App />);
    harness.openMatchSetup();

    const landingHero = harness.screen.getByTestId("landing-hero");
    const playerControlButton = harness.screen.getByRole("button", { name: "Control Player" });
    const ballControlButton = harness.screen.getByRole("button", { name: "Control Ball" });

    expect(harness.within(landingHero).getByText("Match Setup")).toBeInTheDocument();
    expect(harness.within(landingHero).getByTestId("landing-menu-body")).toBeInTheDocument();
    expect(harness.within(landingHero).getByRole("button", { name: "Back to Title" })).toBeInTheDocument();
    expect(harness.within(landingHero).getByRole("button", { name: "Start Match" })).toBeInTheDocument();
    expect(harness.within(landingHero).getByLabelText("Ball Size")).toHaveValue(
      String(harness.PUBLIC_GAME_CONFIG.defaults.ballScale)
    );
    expect(harness.within(landingHero).getByLabelText("AI Pace")).toHaveValue(
      String(harness.PUBLIC_GAME_CONFIG.defaults.aiPaceMultiplier)
    );
    expect(harness.within(landingHero).getByLabelText("Difficulty")).toHaveValue(
      harness.PUBLIC_GAME_CONFIG.defaults.difficulty
    );
    expect(harness.within(landingHero).getByLabelText("Camera POV")).toHaveValue(
      harness.PUBLIC_GAME_CONFIG.defaults.cameraMode
    );
    expect(harness.within(landingHero).getByLabelText("Movement Mapping")).toHaveValue(
      harness.PUBLIC_GAME_CONFIG.defaults.movementMappingMode
    );
    expect(harness.within(landingHero).getByLabelText("Start Sound")).toBeChecked();
    expect(playerControlButton).toHaveAttribute(
      "aria-pressed",
      harness.PUBLIC_GAME_CONFIG.defaults.controlTarget === "player" ? "true" : "false"
    );
    expect(ballControlButton).toHaveAttribute(
      "aria-pressed",
      harness.PUBLIC_GAME_CONFIG.defaults.controlTarget === "ball" ? "true" : "false"
    );
    expect(document.querySelector(".overlay")).not.toBeInTheDocument();
  });

  test("uses the compact mobile setup shell and hides desktop-only ball control on touch devices", () => {
    harness.mockMobileRuntime();

    harness.render(<harness.App />);
    harness.openMatchSetup();

    expect(harness.screen.getByText("Advanced settings")).toBeInTheDocument();
    expect(harness.screen.queryByRole("button", { name: "Control Ball" })).not.toBeInTheDocument();
    expect(
      harness.screen.getByText("Mobile v1 is player-only. Ball control stays available in desktop mode.")
    ).toBeInTheDocument();
    expect(harness.screen.getByLabelText("Input Mode")).toHaveValue("auto");
  });

  test("returns from the setup menu back to the configured title harness.screen without starting", () => {
    harness.render(<harness.App />);
    harness.openMatchSetup();

    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Back to Title" }));

    const landingHero = harness.screen.getByTestId("landing-hero");
    expect(harness.within(landingHero).getByRole("button", { name: "Press Start" })).toBeInTheDocument();
    expect(harness.within(landingHero).getByRole("button", { name: "Match Setup" })).toBeInTheDocument();
    expect(harness.screen.queryByTestId("landing-menu-body")).not.toBeInTheDocument();
    expect(harness.screen.getByText("Status: Idle")).toBeInTheDocument();
  });

  test("renders the mobile match shell, tutorial, and bottom sheet on touch-first devices", () => {
    harness.mockMobileRuntime();

    harness.render(<harness.App />);
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Press Start" }));

    expect(harness.screen.getByTestId("mobile-tutorial")).toBeInTheDocument();
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Start Playing" }));
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Skip Intro" }));

    expect(harness.screen.getByTestId("mobile-hud")).toBeInTheDocument();
    expect(harness.screen.getByTestId("mobile-control-dock")).toBeInTheDocument();
    expect(document.querySelector(".overlay")).not.toBeInTheDocument();

    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Menu" }));
    expect(harness.screen.getByTestId("mobile-bottom-sheet")).toBeInTheDocument();
    expect(harness.screen.getByLabelText("Left-Handed Layout")).toBeInTheDocument();
    expect(harness.screen.getByLabelText("Control Size")).toBeInTheDocument();
  });

  test("applies left-handed mobile control layout from the compact sheet settings", () => {
    harness.mockMobileRuntime();

    harness.render(<harness.App />);
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Press Start" }));
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Start Playing" }));
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Skip Intro" }));
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Menu" }));
    harness.fireEvent.click(harness.screen.getByLabelText("Left-Handed Layout"));
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Close" }));

    expect(harness.screen.getByTestId("mobile-control-dock")).toHaveClass("is-left-handed");
  });

  test("plays the landing sting only on explicit match start", () => {
    harness.render(<harness.App />);

    expect(harness.getMockAudioInstances()).toHaveLength(0);
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Press Start" }));
    expect(harness.getMockAudioInstances()).toHaveLength(1);
    expect(harness.getMockAudioInstances()[0].play).toHaveBeenCalledTimes(1);
  });

  test("keeps the landing sting muted when start sound is disabled", () => {
    harness.render(<harness.App />);

    harness.openMatchSetup();
    harness.fireEvent.click(harness.screen.getByLabelText("Start Sound"));
    harness.fireEvent.click(harness.screen.getByRole("button", { name: "Start Match" }));
    expect(harness.getMockAudioInstances()).toHaveLength(0);
  });

  test("allows switching between player and ball control targets", () => {
    harness.render(<harness.App />);
    harness.openMatchSetup();

    const playerControlButton = harness.screen.getByRole("button", { name: "Control Player" });
    const ballControlButton = harness.screen.getByRole("button", { name: "Control Ball" });

    expect(playerControlButton).toHaveAttribute("aria-pressed", "true");
    expect(ballControlButton).toHaveAttribute("aria-pressed", "false");
    expect(harness.screen.queryByTestId("shot-meter")).not.toBeInTheDocument();

    harness.fireEvent.click(ballControlButton);

    expect(playerControlButton).toHaveAttribute("aria-pressed", "false");
    expect(ballControlButton).toHaveAttribute("aria-pressed", "true");
    expect(harness.screen.queryByTestId("shot-meter")).not.toBeInTheDocument();
  });

  test("shows six soccer camera POV options in the menu", () => {
    harness.render(<harness.App />);
    harness.openMatchSetup();

    const freeRoamButton = harness.screen.getByRole("button", { name: "Free Roam" });
    expect(harness.screen.getByRole("button", { name: "Broadcast Wide" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    harness.fireEvent.click(freeRoamButton);

    expect(freeRoamButton).toHaveAttribute("aria-pressed", "true");
  });

  test("shows movement mapping select with Auto default", () => {
    harness.render(<harness.App />);

    harness.openMatchSetup();
    const mappingSelect = harness.screen.getByLabelText("Movement Mapping");
    expect(mappingSelect).toHaveValue(harness.PUBLIC_GAME_CONFIG.defaults.movementMappingMode);
  });

  test("uses clickable difficulty cards and keeps readability labels", () => {
    harness.render(<harness.App />);
    harness.openMatchSetup();

    expect(harness.screen.getByRole("button", { name: /^Normal/i })).toHaveAttribute("aria-pressed", "true");
    harness.fireEvent.click(harness.screen.getByRole("button", { name: /^Hard/i }));
    expect(harness.screen.getByRole("button", { name: /^Hard/i })).toHaveAttribute("aria-pressed", "true");
    expect(harness.screen.getByLabelText("Difficulty")).toHaveValue("hard");
  });

  test("shows advanced options when the match setup panel opens", () => {
    harness.render(<harness.App />);

    expect(harness.screen.queryByLabelText("AI Pace")).not.toBeInTheDocument();
    harness.openMatchSetup();
    expect(harness.screen.getByLabelText("Ball Size")).toHaveValue(
      String(harness.PUBLIC_GAME_CONFIG.defaults.ballScale)
    );
    expect(harness.screen.getByLabelText("AI Pace")).toHaveValue(
      String(harness.PUBLIC_GAME_CONFIG.defaults.aiPaceMultiplier)
    );
    expect(harness.screen.getByText(`${Math.round(harness.PUBLIC_GAME_CONFIG.defaults.aiPaceMultiplier * 100)}%`)).toBeInTheDocument();
    expect(harness.screen.getByLabelText("Start Sound")).toHaveProperty(
      "checked",
      harness.PUBLIC_GAME_CONFIG.defaults.soundEnabled
    );
  });

  test("does not expose the test API when the feature flag is disabled", () => {
    harness.PUBLIC_GAME_CONFIG.features.enableE2ETestApi = false;
    window.__SOCCER_E2E__ = true;

    harness.render(<harness.App />);

    expect(window.__SOCCER_TEST_API__).toBeUndefined();
  });

  test("exposes the test API when the feature flag and window flag are both enabled", async () => {
    harness.PUBLIC_GAME_CONFIG.features.enableE2ETestApi = true;
    window.__SOCCER_E2E__ = true;

    harness.render(<harness.App />);

    await harness.waitFor(() => {
      expect(window.__SOCCER_TEST_API__).toBeTruthy();
    });
  });


});

