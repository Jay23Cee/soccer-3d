import { expect, test } from "@playwright/test";
import * as harness from "../matchFlowHarness";

async function getTopmostTestIdAtCenter(page, testId: string) {
  return page.evaluate((nextTestId) => {
    const target = document.querySelector(`[data-testid="${nextTestId}"]`);
    if (!(target instanceof HTMLElement)) {
      return null;
    }

    const rect = target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const elementAtPoint = document.elementFromPoint(centerX, centerY);
    return elementAtPoint?.closest("[data-testid]")?.getAttribute("data-testid") || null;
  }, testId);
}

async function getCenterPointForTestId(page, testId: string) {
  return page.evaluate((nextTestId) => {
    const target = document.querySelector(`[data-testid="${nextTestId}"]`);
    if (!(target instanceof HTMLElement)) {
      return null;
    }

    const rect = target.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  }, testId);
}

test.describe("Mobile Shell", () => {
test("mobile input mode uses the compact landing shell and hides desktop-only ball control", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.forceMobileInputMode(page);

  await expect(page.getByText("Advanced settings")).toBeVisible();
  await expect(
    page.getByText("Mobile v1 is player-only. Ball control stays available in desktop mode.")
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Control Ball" })).toHaveCount(0);
});

test("landscape mobile keeps start-match reachable and uses compact in-match chrome", async ({
  page,
}) => {
  await page.setViewportSize({ width: 915, height: 412 });
  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.openMatchSetup(page);
  await page.getByLabel("Input Mode").selectOption("mobile", { force: true });
  await expect(page.getByLabel("Input Mode")).toHaveValue("mobile");

  await expect(page.getByRole("button", { name: "Start Match" })).toBeVisible();
  await expect(page.getByTestId("orientation-recommendation")).toHaveCount(0);

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await harness.waitForMatchInPlay(page);

  await expect(page.getByTestId("mobile-hud")).toBeVisible();
  await expect(page.getByTestId("mobile-menu-button")).toBeVisible();
  await expect(page.getByTestId("mobile-live-score")).toBeVisible();
  await expect(page.getByTestId("mobile-live-score")).toContainText("BRA");
  await expect(page.getByTestId("broadcast-scoreboard")).toHaveCount(0);
  await expect(page.getByTestId("active-player-label")).toHaveCount(0);
  await expect(page.getByTestId("shot-meter")).toHaveCount(0);
  await expect(page.getByTestId("stamina-meter")).toHaveCount(0);

  await harness.openMobileMenu(page);
  await expect(page.getByTestId("mobile-menu-overlay")).toBeVisible();
  await expect.poll(async () => (await harness.getMatchSnapshot(page)).gameState).toBe("paused");
  await expect(page.getByTestId("mobile-menu-scorecard")).toBeVisible();
  await expect(page.getByTestId("active-player-label")).toBeVisible();
  await harness.closeMobileMenu(page);
  await expect.poll(async () => (await harness.getMatchSnapshot(page)).gameState).toBe("in_play");
});

test("landscape mobile goal replay keeps the compact HUD and shows the replay card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 915, height: 412 });
  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.openMatchSetup(page);
  await page.getByLabel("Input Mode").selectOption("mobile", { force: true });
  await expect(page.getByLabel("Input Mode")).toHaveValue("mobile");

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await harness.waitForMatchInPlay(page);
  await harness.dismissMobileTutorial(page);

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

  await expect(page.getByTestId("mobile-hud")).toBeVisible();
  await expect(page.getByTestId("mobile-live-score")).toHaveAttribute("data-layout", "replay-card");
  await expect(page.getByTestId("mobile-replay-title")).toHaveText("Goal Replay");
  await expect(page.getByTestId("mobile-live-score")).toContainText("BRA 1 - 0 ARG");
  const skipReplayButton = page.getByTestId("skip-replay-button");
  await expect(skipReplayButton).toBeVisible();
  await expect(page.getByTestId("replay-world-label")).toHaveCount(0);
  await expect
    .poll(async () => {
      const replaySnapshot = await harness.getMatchSnapshot(page);
      return `${replaySnapshot.runtimePolicy.hudMode}:${replaySnapshot.runtimePolicy.orientation}:${replaySnapshot.activeCameraMode}`;
    })
    .toBe("compactMobile:landscape:replay");
  await page.keyboard.press("KeyR");
  await harness.waitForMatchInPlay(page);
  await expect(page.getByTestId("skip-replay-button")).toHaveCount(0);
});

test("portrait mobile keeps the landscape hint non-blocking during gameplay", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.forceMobileInputMode(page);

  await expect(page.getByTestId("orientation-recommendation")).toHaveText("Best played in landscape.");

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await harness.waitForMatchInPlay(page);

  await expect(page.getByTestId("mobile-control-dock")).toBeVisible();
  await expect(page.getByTestId("mobile-live-score")).toBeVisible();
  await expect(page.getByTestId("orientation-recommendation")).toHaveText("Best played in landscape.");
});


test("dragging the mobile joystick moves the active player and the primary action can shoot", async ({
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

  const initialSnapshot = await harness.getMatchSnapshot(page);
  const initialPosition = JSON.stringify(initialSnapshot.playerStates.player_one.position);

  await harness.dragMobileJoystick(page, 0, -60, 320);

  await page.waitForFunction((startingPosition) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const nextPosition = soccerWindow.__SOCCER_TEST_API__.getSnapshot().playerStates.player_one.position;
    return JSON.stringify(nextPosition) !== startingPosition;
  }, initialPosition);

  await harness.stageScenario(page, "teamOneCarry");
  await harness.dismissMobileTutorial(page);

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "in_play" &&
      snapshot.possessionState?.teamId === "teamOne" &&
      snapshot.possessionState?.playerId === "player_one"
    );
  });

  await expect(page.getByTestId("mobile-primary-action")).toContainText("Shoot");
  const shotHold = await harness.beginPointerHold(page, "mobile-primary-action", 11);
  await expect(page.getByTestId("mobile-live-shot-meter")).toBeVisible();
  await page.waitForTimeout(550);
  await harness.endPointerHold(page, "mobile-primary-action", shotHold);

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.ballSnapshot?.mode === "released" && snapshot.possessionState === null;
  });
});

test("mobile sprint surfaces the live stamina meter while sprint is active", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.forceMobileInputMode(page);

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await harness.waitForMatchInPlay(page);
  await harness.dismissMobileTutorial(page);

  const joystickHold = await harness.beginMobileJoystickHold(page, 0, -60, 7);
  const sprintHold = await harness.beginPointerHold(page, "mobile-sprint-action", 13);

  await expect(page.getByTestId("mobile-live-stamina-meter")).toBeVisible();
  await expect(page.getByTestId("mobile-live-stamina-meter")).toContainText("Stamina");
  await page.waitForTimeout(650);

  await harness.endPointerHold(page, "mobile-sprint-action", sprintHold);
  await harness.endMobileJoystickHold(page, joystickHold);
  await expect(page.getByTestId("mobile-live-stamina-meter")).toHaveCount(0, { timeout: 5_000 });
});

test("holding the joystick across replay skip resumes movement without a retouch", async ({ page }) => {
  test.setTimeout(45_000);

  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.forceMobileInputMode(page);

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await harness.waitForMatchInPlay(page);
  await harness.dismissMobileTutorial(page);

  const joystickHold = await harness.beginMobileJoystickHold(page, 0, -60, 7);
  const startingPosition = JSON.stringify((await harness.getMatchSnapshot(page)).playerStates.player_one.position);

  await page.waitForFunction((previousPosition) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    return JSON.stringify(soccerWindow.__SOCCER_TEST_API__.getSnapshot().playerStates.player_one.position) !== previousPosition;
  }, startingPosition);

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

  await harness.dismissMobileTutorial(page);
  const skipReplayButton = page.getByTestId("skip-replay-button");
  await expect(skipReplayButton).toBeVisible();
  await expect.poll(async () => getTopmostTestIdAtCenter(page, "skip-replay-button")).toBe(
    "skip-replay-button"
  );
  const skipReplayButtonCenter = await getCenterPointForTestId(page, "skip-replay-button");
  expect(skipReplayButtonCenter).not.toBeNull();
  await page.mouse.click(skipReplayButtonCenter!.x, skipReplayButtonCenter!.y);
  await harness.waitForMatchInPlay(page);

  const resumedPosition = JSON.stringify((await harness.getMatchSnapshot(page)).playerStates.player_one.position);
  await page.waitForFunction((previousPosition) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    return JSON.stringify(soccerWindow.__SOCCER_TEST_API__.getSnapshot().playerStates.player_one.position) !== previousPosition;
  }, resumedPosition);

  await harness.endMobileJoystickHold(page, joystickHold);
});

test("mobile highlights keep skip replay tappable above the dock", async ({ page }) => {
  test.setTimeout(45_000);

  await harness.enableSoccerE2EHarness(page);
  await harness.gotoLanding(page);
  await harness.waitForSoccerTestApi(page);
  await harness.forceMobileInputMode(page);

  await harness.clickLandingHubButton(page, "Start Match");
  await harness.dismissMobileTutorial(page);
  await harness.skipIntroIfVisible(page);
  await harness.waitForMatchInPlay(page);
  await harness.dismissMobileTutorial(page);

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
      snapshot.replayState.isPlaying === false
    );
  });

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
      snapshot.replayState.source === "highlights" &&
      snapshot.replayState.isPlaying === true
    );
  });

  const skipReplayButton = page.getByTestId("skip-replay-button");
  await expect(skipReplayButton).toBeVisible();
  await expect.poll(async () => getTopmostTestIdAtCenter(page, "skip-replay-button")).toBe(
    "skip-replay-button"
  );
  const skipReplayButtonCenter = await getCenterPointForTestId(page, "skip-replay-button");
  expect(skipReplayButtonCenter).not.toBeNull();
  await page.mouse.click(skipReplayButtonCenter!.x, skipReplayButtonCenter!.y);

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
});


});


