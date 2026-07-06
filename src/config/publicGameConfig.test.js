import { describe, expect, it } from "vitest";
import { createPublicGameConfig } from "./publicGameConfig";

describe("createPublicGameConfig", () => {
  it("returns the documented defaults when env is empty", () => {
    const config = createPublicGameConfig({});

    expect(config.app).toEqual({
      title: "Goal Rush",
      shortName: "GoalRush",
      description:
        "Goal Rush is a browser-based arcade soccer prototype with retro-inspired presentation, physics, scoring, and match controls.",
    });
    expect(config.teams.teamOne).toMatchObject({
      name: "Brazil",
      shortName: "BRA",
      flagTheme: "brazil",
      flagClass: "flag-brazil",
    });
    expect(config.teams.teamTwo).toMatchObject({
      name: "Argentina",
      shortName: "ARG",
      flagTheme: "argentina",
      flagClass: "flag-argentina",
    });
    expect(config.defaults).toEqual({
      ballScale: 1,
      difficulty: "normal",
      cameraMode: "broadcast-wide",
      controlTarget: "player",
      inputModeOverride: "auto",
      soundEnabled: true,
      aiPaceMultiplier: 0.85,
      movementMappingMode: "auto",
    });
    expect(config.features.enableE2ETestApi).toBe(false);
  });

  it("falls back on invalid enum values and clamps numeric defaults to the existing UI ranges", () => {
    const config = createPublicGameConfig({
      VITE_TEAM_ONE_FLAG_THEME: "unknown",
      VITE_TEAM_TWO_FLAG_THEME: "invalid",
      VITE_DEFAULT_DIFFICULTY: "legendary",
      VITE_DEFAULT_CAMERA_MODE: "sideline",
      VITE_DEFAULT_CONTROL_TARGET: "keeper",
      VITE_DEFAULT_INPUT_MODE_OVERRIDE: "controller",
      VITE_DEFAULT_MOVEMENT_MAPPING_MODE: "diagonal",
      VITE_DEFAULT_BALL_SCALE: "2.9",
      VITE_DEFAULT_AI_PACE_MULTIPLIER: "0.63",
    });

    expect(config.teams.teamOne.flagTheme).toBe("brazil");
    expect(config.teams.teamTwo.flagTheme).toBe("argentina");
    expect(config.defaults.difficulty).toBe("normal");
    expect(config.defaults.cameraMode).toBe("broadcast-wide");
    expect(config.defaults.controlTarget).toBe("player");
    expect(config.defaults.inputModeOverride).toBe("auto");
    expect(config.defaults.movementMappingMode).toBe("auto");
    expect(config.defaults.ballScale).toBe(2);
    expect(config.defaults.aiPaceMultiplier).toBe(0.65);
  });

  it("parses booleans and rejects invalid boolean strings", () => {
    const enabledConfig = createPublicGameConfig({
      VITE_DEFAULT_SOUND_ENABLED: "false",
      VITE_ENABLE_E2E_TEST_API: "true",
    });
    const fallbackConfig = createPublicGameConfig({
      VITE_DEFAULT_SOUND_ENABLED: "sometimes",
      VITE_ENABLE_E2E_TEST_API: "enabled",
    });

    expect(enabledConfig.defaults.soundEnabled).toBe(false);
    expect(enabledConfig.features.enableE2ETestApi).toBe(true);
    expect(fallbackConfig.defaults.soundEnabled).toBe(true);
    expect(fallbackConfig.features.enableE2ETestApi).toBe(false);
  });

  it("uses provided public branding strings when they are non-empty", () => {
    const config = createPublicGameConfig({
      VITE_APP_TITLE: "Night Derby",
      VITE_APP_SHORT_NAME: "Derby",
      VITE_APP_DESCRIPTION: "Private-feeling public build",
      VITE_TEAM_ONE_NAME: "Milan",
      VITE_TEAM_ONE_SHORT_NAME: "MIL",
      VITE_TEAM_TWO_NAME: "Tokyo",
      VITE_TEAM_TWO_SHORT_NAME: "TYO",
    });

    expect(config.app).toEqual({
      title: "Night Derby",
      shortName: "Derby",
      description: "Private-feeling public build",
    });
    expect(config.teams.teamOne.name).toBe("Milan");
    expect(config.teams.teamOne.shortName).toBe("MIL");
    expect(config.teams.teamTwo.name).toBe("Tokyo");
    expect(config.teams.teamTwo.shortName).toBe("TYO");
  });

  it("parses the input mode override when it is valid", () => {
    const config = createPublicGameConfig({
      VITE_DEFAULT_INPUT_MODE_OVERRIDE: "mobile",
    });

    expect(config.defaults.inputModeOverride).toBe("mobile");
  });
});
