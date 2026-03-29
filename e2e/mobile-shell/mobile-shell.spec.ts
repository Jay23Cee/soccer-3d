import { expect, test } from "@playwright/test";
import * as harness from "../matchFlowHarness";

test.describe("Mobile Shell", () => {
test("mobile input mode uses the compact landing shell and hides desktop-only ball control", async ({
  page,
}) => {
  await page.goto("/");
  await harness.forceMobileInputMode(page);

  await expect(page.getByText("Advanced settings")).toBeVisible();
  await expect(
    page.getByText("Mobile v1 is player-only. Ball control stays available in desktop mode.")
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Control Ball" })).toHaveCount(0);
});


test("dragging the mobile joystick moves the active player and the primary action can shoot", async ({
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

  await harness.holdPointerButton(page, "mobile-primary-action", 320);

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


});


