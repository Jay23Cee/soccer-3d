import { expect, test } from "@playwright/test";
import * as harness from "../matchFlowHarness";

test.describe("Smoke", () => {
test("@smoke landing boot shows the title screen and primary entry points", async ({ page }) => {
  await harness.gotoLanding(page);

  await expect(page.getByTestId("landing-hero")).toBeVisible();
  await expect(page.getByRole("button", { name: "Press Start" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Match Setup" })).toBeVisible();
  await expect(page.getByText(harness.PUBLIC_GAME_CONFIG.app.title).first()).toBeVisible();
  await expect(page.getByText("Status: Idle")).toBeVisible();
  await expect(page.locator(".overlay")).toHaveCount(0);
});

test("@smoke starts a match and skips intro into active play", async ({ page }) => {
  await harness.gotoLanding(page);
  await expect(page.getByTestId("landing-hero")).toBeVisible();
  await expect(page.locator(".overlay")).toHaveCount(0);
  await expect(page.getByText(harness.PUBLIC_GAME_CONFIG.app.title).first()).toBeVisible();
  await harness.startMatchAndSkipIntro(page);
});

test("@smoke supports control target switching from player to ball", async ({ page }, testInfo) => {
  await harness.gotoLanding(page);
  await harness.openMatchSetup(page);

  const playerControl = page.getByRole("button", { name: "Control Player" });
  const ballControl = page.getByRole("button", { name: "Control Ball" });
  const isDesktopProject = testInfo.project.name === "desktop-chromium";

  await expect(playerControl).toHaveAttribute("aria-pressed", "true");
  if (!isDesktopProject) {
    await expect(ballControl).toHaveCount(0);
    await expect(
      page.getByText("Mobile v1 is player-only. Ball control stays available in desktop mode.")
    ).toBeVisible();
    return;
  }

  await expect(ballControl).toHaveAttribute("aria-pressed", "false");
  await harness.clickLandingHubButton(page, "Control Ball");
  await expect(playerControl).toHaveAttribute("aria-pressed", "false");
  await expect(ballControl).toHaveAttribute("aria-pressed", "true");
});


test("@smoke mobile mode renders the compact match shell and full-screen pause menu without the desktop overlay", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.forceMobileInputMode(page);

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await harness.waitForMatchInPlay(page);
  await harness.dismissMobileTutorial(page);

  await expect(page.getByTestId("mobile-hud")).toBeVisible();
  await expect(page.getByTestId("mobile-control-dock")).toBeVisible();
  await expect(page.locator(".overlay")).toHaveCount(0);

  const snapshot = await harness.getMatchSnapshot(page);
  expect(snapshot.runtimePolicy.interactionMode).toBe("mobile");
  expect(snapshot.mobileControlsEnabled).toBe(true);

  await harness.openMobileMenu(page);
  await expect(page.getByTestId("mobile-menu-overlay")).toBeVisible();
  await expect.poll(async () => (await harness.getMatchSnapshot(page)).gameState).toBe("paused");
  await expect(page.getByLabel("Left-Handed Layout")).toBeVisible();
  await harness.closeMobileMenu(page);
  await expect.poll(async () => (await harness.getMatchSnapshot(page)).gameState).toBe("in_play");
  await expect(page.getByTestId("mobile-menu-overlay")).toHaveCount(0);
});


test("@smoke goal to replay to full time happy path", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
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

  const replaySnapshot = await harness.getMatchSnapshot(page);
  if (replaySnapshot.mobileControlsEnabled) {
    await expect(page.getByTestId("mobile-live-score")).toBeVisible();
    await expect(page.getByTestId("mobile-live-score")).toContainText("Replay");
    await expect(page.getByTestId("replay-world-label")).toHaveCount(0);
  }

  await expect(page.getByTestId("skip-replay-button")).toBeVisible();
  await page.keyboard.press("KeyR");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.gameState === "in_play" && snapshot.replayState.isPlaying === false;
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
      snapshot.gameState === "ended" && snapshot.replayState.isPlaying === false
    );
  });

  await expect(page.getByTestId("full-time-presentation")).toBeVisible();
  await expect(page.getByTestId("full-time-end-card")).toBeVisible();
  await expect(page.getByTestId("score-team-one")).not.toHaveText("0");
});


});


