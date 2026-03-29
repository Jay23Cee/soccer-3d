import { expect, test } from "@playwright/test";
import * as harness from "../matchFlowHarness";

test.describe("Smoke", () => {
test("@smoke landing boot shows the title screen and primary entry points", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("landing-hero")).toBeVisible();
  await expect(page.getByRole("button", { name: "Press Start" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Match Setup" })).toBeVisible();
  await expect(page.getByText(harness.PUBLIC_GAME_CONFIG.app.title).first()).toBeVisible();
  await expect(page.getByText("Status: Idle")).toBeVisible();
  await expect(page.locator(".overlay")).toHaveCount(0);
});

test("@smoke starts a match and skips intro into active play", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("landing-hero")).toBeVisible();
  await expect(page.locator(".overlay")).toHaveCount(0);
  await expect(page.getByText(harness.PUBLIC_GAME_CONFIG.app.title).first()).toBeVisible();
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
});

test("@smoke supports control target switching from player to ball", async ({ page }) => {
  await page.goto("/");
  await harness.openMatchSetup(page);

  const playerControl = page.getByRole("button", { name: "Control Player" });
  const ballControl = page.getByRole("button", { name: "Control Ball" });

  await expect(playerControl).toHaveAttribute("aria-pressed", "true");
  await expect(ballControl).toHaveAttribute("aria-pressed", "false");

  await harness.clickLandingHubButton(page, "Control Ball");

  await expect(playerControl).toHaveAttribute("aria-pressed", "false");
  await expect(ballControl).toHaveAttribute("aria-pressed", "true");
});


test("@smoke mobile mode renders the compact match shell and bottom sheet without the desktop overlay", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.forceMobileInputMode(page);

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await expect(page.getByText("Status: In Play")).toBeVisible({ timeout: 20_000 });
  await harness.dismissMobileTutorial(page);

  await expect(page.getByTestId("mobile-hud")).toBeVisible();
  await expect(page.getByTestId("mobile-control-dock")).toBeVisible();
  await expect(page.locator(".overlay")).toHaveCount(0);

  const snapshot = await harness.getMatchSnapshot(page);
  expect(snapshot.runtimePolicy.interactionMode).toBe("mobile");
  expect(snapshot.mobileControlsEnabled).toBe(true);

  await harness.openMobileMenu(page);
  await expect(page.getByTestId("mobile-bottom-sheet")).toBeVisible();
  await expect(page.getByLabel("Left-Handed Layout")).toBeVisible();
  await page
    .getByTestId("mobile-bottom-sheet")
    .getByRole("button", { name: /^Close$/ })
    .evaluate((element) => {
      (element as HTMLButtonElement).click();
    });
  await expect(page.getByTestId("mobile-bottom-sheet")).toHaveCount(0);
});


test("@smoke goal to replay to full time happy path", async ({ page }) => {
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
      snapshot.activeCameraMode === "end-orbit" &&
      snapshot.archivedReplayCount === 1
    );
  });

  await expect(page.getByTestId("full-time-presentation")).toBeVisible();
  await expect(page.getByTestId("full-time-end-card")).toBeVisible();
  await expect(page.getByTestId("score-team-one")).toHaveText("1");
});


});


