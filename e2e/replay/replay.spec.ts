import { expect, test } from "@playwright/test";
import * as harness from "../matchFlowHarness";

test.describe("Replay", () => {
test("replays a goal, resets the field, and hands kickoff to the conceding team", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);

  await harness.clickLandingStartMatch(page);
  await expect(page.getByText("Status: Pre-match Intro")).toBeVisible({ timeout: 15_000 });

  const skipIntroButton = page.getByRole("button", { name: "Skip Intro" });
  const canSkip = await skipIntroButton
    .isVisible({ timeout: 4_000 })
    .catch(() => false);
  if (canSkip) {
    await skipIntroButton.click({ timeout: 2_000 }).catch(() => {});
  }

  await expect(page.getByText("Status: In Play")).toBeVisible({ timeout: 20_000 });
  await harness.openOptionsPanel(page);
  await page.getByLabel("Movement Mapping").selectOption("world");

  const initialSnapshot = await harness.getMatchSnapshot(page);
  const playerOneSpawnPosition = harness.PLAYER_PROFILES.player_one.startPosition;
  const serializedPlayerOneSpawnPosition = JSON.stringify(playerOneSpawnPosition);
  expect(initialSnapshot.activePlayerId).toBe("player_one");

  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(250);
  await page.keyboard.up("ArrowUp");

  await page.waitForFunction((spawnPosition) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    return JSON.stringify(soccerWindow.__SOCCER_TEST_API__.getSnapshot().playerStates.player_one.position) !== spawnPosition;
  }, serializedPlayerOneSpawnPosition);

  await harness.triggerGoal(page, "teamOne");

  await expect(page.getByTestId("score-team-one")).toHaveText("1");
  await expect(page.locator(".status-label")).toHaveText("Status: Goal Scored");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.gameState === "goal_scored" && snapshot.replayState.isPlaying === true;
  });

  await expect(page.locator(".status-label")).toHaveText("Status: Goal Scored | Replay");
  await expect(page.getByTestId("replay-state")).toContainText("goal");

  await page.keyboard.press("KeyR");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.lastKickoff?.teamId === "teamTwo" &&
      snapshot.lastKickoff?.takerId === "opponent_one" &&
      snapshot.lastKickoff?.status === "completed"
    );
  });

  await page.waitForFunction((spawnPosition) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    const playerOnePosition = snapshot.playerStates.player_one.position;
    const isAtSpawn = playerOnePosition.every(
      (value, index) => Math.abs(value - spawnPosition[index]) <= 0.05
    );
    return (
      snapshot.gameState === "in_play" &&
      snapshot.replayState.isPlaying === false &&
      isAtSpawn
    );
  }, playerOneSpawnPosition);

  const finalSnapshot = await harness.getMatchSnapshot(page);
  expect(finalSnapshot.activePlayerId).toBe("player_one");
  expect(finalSnapshot.playerStates.player_one.position).toEqual(playerOneSpawnPosition);
  await expect(page.getByText("Status: In Play")).toBeVisible();
});


test("halftime cuts a live replay, exposes the cutover state, and preserves the archived clip", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.triggerGoal(page, "teamOne");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.replayState.isPlaying === true;
  });

  await harness.setMatchTimeLeft(page, 60);

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "halftime" &&
      snapshot.halftimeState.active === true &&
      snapshot.halftimeState.replayCutoverTriggered === true &&
      snapshot.replayState.isPlaying === false &&
      snapshot.archivedReplayCount === 1
    );
  });

  await expect(page.getByText("Status: Halftime")).toBeVisible();
  await expect(page.getByTestId("halftime-overlay")).toBeVisible();
  await expect(page.getByTestId("skip-replay-button")).toHaveCount(0);
  await expect(page.getByTestId("skip-halftime-button")).toBeEnabled({ timeout: 2_000 });
  await page.getByTestId("skip-halftime-button").click();

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.currentHalf === 2 &&
      snapshot.halftimeState.active === false &&
      snapshot.replayState.mode === "idle" &&
      snapshot.archivedReplayCount === 1
    );
  });
});

test("full time switches to the end presentation and restores the saved POV after restart", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.openOptionsPanel(page);
  await page.getByLabel("Camera POV").selectOption("free-roam");

  await harness.setMatchTimeLeft(page, 1);

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "ended" &&
      snapshot.activeCameraMode === "end-orbit" &&
      snapshot.cameraSelectionLocked === true
    );
  });

  await expect(page.getByText("Status: Match Ended")).toBeVisible();
  await expect(page.getByTestId("full-time-presentation")).toBeVisible();
  await expect(page.getByTestId("full-time-end-card")).toBeVisible();
  await expect(page.getByTestId("full-time-end-card")).toHaveAttribute(
    "data-layout",
    "screen-modal"
  );
  await expect(page.getByTestId("full-time-team-one-flag")).toBeVisible();
  await expect(page.getByTestId("full-time-team-two-flag")).toBeVisible();
  await expect(page.getByTestId("full-time-team-one-score")).toHaveText("0");
  await expect(page.getByTestId("full-time-team-two-score")).toHaveText("0");
  const viewportSize = page.viewportSize();
  const fullTimeCardBox = await page.getByTestId("full-time-end-card").boundingBox();
  expect(viewportSize).not.toBeNull();
  expect(fullTimeCardBox).not.toBeNull();
  expect(fullTimeCardBox!.width / viewportSize!.width).toBeGreaterThan(0.75);
  expect(fullTimeCardBox!.height / viewportSize!.height).toBeGreaterThan(0.55);
  await expect(page.getByTestId("broadcast-scoreboard")).toHaveAttribute(
    "data-presentation-mode",
    "backup"
  );
  await expect(page.getByTestId("score-team-one")).toHaveText("0");
  await expect(page.getByTestId("score-team-two")).toHaveText("0");
  await expect(page.getByLabel("Camera POV")).toBeDisabled();
  await expect(page.getByTestId("watch-highlights-button")).toHaveCount(0);

  await page.getByRole("button", { name: "Restart Match" }).click();
  await expect(page.getByText("Status: Idle")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("landing-hero")).toBeVisible();

  await harness.openMatchSetup(page);
  await expect(page.getByLabel("Camera POV")).toHaveValue("free-roam");
  await expect(page.getByLabel("Camera POV")).toBeEnabled();
  await harness.clickLandingHubButton(page, "Start Match");
  await expect(page.getByText("Status: Pre-match Intro")).toBeVisible({ timeout: 15_000 });

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.gameState === "intro" && snapshot.activeCameraMode === "free-roam";
  });
});

test("full time highlights can be launched on demand, skipped, and cleared on restart", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.triggerGoal(page, "teamOne");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.gameState === "goal_scored" && snapshot.replayState.isPlaying === true;
  });

  await expect(page.getByTestId("skip-replay-button")).toBeVisible();
  await page.keyboard.press("KeyR");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.gameState === "in_play" && snapshot.archivedReplayCount === 1;
  });

  await harness.setMatchTimeLeft(page, 1);

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "ended" &&
      snapshot.archivedReplayCount === 1 &&
      snapshot.replayBufferedFrameCount === 0
    );
  });

  await expect(page.getByTestId("watch-highlights-button")).toBeVisible();
  await page.getByTestId("watch-highlights-button").click({ force: true });

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "ended" &&
      snapshot.activeCameraMode === "replay" &&
      snapshot.replayState.source === "highlights" &&
      snapshot.replayState.isPlaying === true &&
      snapshot.replayState.playlistLength === 1
    );
  });

  await expect(page.getByText("Status: Match Ended | Replay")).toBeVisible();
  await expect(page.getByTestId("skip-replay-button")).toBeVisible();
  await page.keyboard.press("KeyR");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "ended" &&
      snapshot.replayState.mode === "idle" &&
      snapshot.replayState.source === null
    );
  });

  await expect(page.getByTestId("full-time-end-card")).toBeVisible();
  await page.getByRole("button", { name: "Restart Match" }).click();
  await expect(page.getByText("Status: Idle")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("landing-hero")).toBeVisible();

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.gameState === "idle" && snapshot.archivedReplayCount === 0;
  });
});


});


