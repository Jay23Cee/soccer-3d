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

test.describe("Match Flow", () => {
test("uses the clickable pre-match hub selections when the match starts", async ({ page }) => {
  await page.goto("/");

  await harness.openMatchSetup(page);
  const ballControlButton = page.getByRole("button", { name: "Control Ball" });
  const ballControlAvailable = (await ballControlButton.count()) > 0;
  await harness.clickLandingHubButton(page, "Hard");
  await harness.clickLandingHubButton(page, "Attacking Third");
  if (ballControlAvailable) {
    await harness.clickLandingHubButton(page, "Control Ball");
  } else {
    await expect(
      page.getByText("Mobile v1 is player-only. Ball control stays available in desktop mode.")
    ).toBeVisible();
  }
  await harness.clickLandingHubButton(page, "Start Match");
  await harness.waitForMatchIntro(page);

  const skipIntroButton = page.getByRole("button", { name: "Skip Intro" });
  const canSkip = await skipIntroButton
    .isVisible({ timeout: 4_000 })
    .catch(() => false);
  if (canSkip) {
    await skipIntroButton.click({ timeout: 2_000 }).catch(() => {});
  }

  await harness.waitForMatchInPlay(page);
  if (ballControlAvailable) {
    await expect(page.getByRole("button", { name: "Control Ball" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  } else {
    await expect(page.getByRole("button", { name: "Control Ball" })).toHaveCount(0);
  }

  await harness.openOptionsPanel(page);
  await expect(page.getByLabel("Difficulty")).toHaveValue("hard");
  await expect(page.getByLabel("Camera POV")).toHaveValue("attacking-third");
});

test("returns from the landing setup menu back to the title screen", async ({ page }) => {
  await page.goto("/");
  await harness.openMatchSetup(page);

  await expect(page.getByTestId("landing-menu-body")).toBeVisible();
  await harness.clickLandingHubButton(page, "Back to Title");

  await expect(page.getByRole("button", { name: "Press Start" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Match Setup" })).toBeVisible();
  await expect(page.getByTestId("landing-menu-body")).toHaveCount(0);
  await expect(page.getByText("Status: Idle")).toBeVisible();
});

test("keeps the landing setup menu scrollable on short screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("/");
  await harness.openMatchSetup(page);

  const menuBody = page.getByTestId("landing-menu-body");
  await menuBody.evaluate((element) => {
    element.scrollTop = 0;
  });

  const startingMetrics = await menuBody.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    scrollTop: element.scrollTop,
  }));

  expect(startingMetrics.scrollHeight).toBeGreaterThan(startingMetrics.clientHeight);
  expect(startingMetrics.scrollTop).toBe(0);

  await menuBody.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });

  await expect
    .poll(async () => menuBody.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);

  await expect(page.getByRole("button", { name: "Start Match" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back to Title" })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("shows clickable camera options and supports camera hotkeys", async ({ page }) => {
  await page.goto("/");
  await harness.openMatchSetup(page);

  await expect(page.getByRole("button", { name: "Broadcast Wide" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await harness.clickLandingHubButton(page, "Free Roam");
  await expect(page.getByRole("button", { name: "Free Roam" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await page.keyboard.press("KeyE");
  await expect(page.getByRole("button", { name: "Broadcast Wide" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await page.keyboard.press("Digit4");
  await expect(page.getByRole("button", { name: "Attacking Third" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await page.keyboard.press("Digit6");
  await expect(page.getByRole("button", { name: "Free Roam" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

test("staged Team One possession lets C queue a lofted clear", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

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

  await page.keyboard.press("KeyC");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.possessionState === null &&
      snapshot.ballSnapshot?.mode === "released" &&
      (snapshot.ballSnapshot?.velocity?.[1] || 0) > 2
    );
  });
});

test("keeper catches stage a two-second restart before the auto punt", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.stageScenario(page, "teamOneKeeperCatch");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "restart" &&
      snapshot.pendingRestart?.type === "keeper_punt" &&
      snapshot.pendingRestart?.status === "staged"
    );
  });

  const stagedSnapshot = await harness.getMatchSnapshot(page);
  expect(stagedSnapshot.pendingRestart?.teamId).toBe("teamOne");
  expect(stagedSnapshot.pendingRestart?.takerId).toBe("keeper-team-one");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.gameState === "in_play" &&
      snapshot.eventTimeline.some(
        (event) => event.type === "keeper_punt" && event.teamId === "teamOne"
      )
    );
  }, undefined, { timeout: 4_000 });
});

test("keeps the soccer menu scrollable inside the overlay on short screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("/");

  await harness.clickLandingStartMatch(page);
  await harness.waitForMatchIntro(page);

  const skipIntroButton = page.getByRole("button", { name: "Skip Intro" });
  const canSkip = await skipIntroButton
    .isVisible({ timeout: 4_000 })
    .catch(() => false);
  if (canSkip) {
    await skipIntroButton.click({ timeout: 2_000 }).catch(() => {});
  }

  await harness.waitForMatchInPlay(page);
  await harness.openOptionsPanel(page);

  const mobileMenuOverlay = page.getByTestId("mobile-menu-overlay");
  const overlay = (await mobileMenuOverlay.isVisible({ timeout: 500 }).catch(() => false))
    ? mobileMenuOverlay
    : page.locator(".overlay");
  await overlay.evaluate((element) => {
    element.scrollTop = 0;
  });

  const startingMetrics = await overlay.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    scrollTop: element.scrollTop,
  }));

  expect(startingMetrics.scrollHeight).toBeGreaterThan(startingMetrics.clientHeight);
  expect(startingMetrics.scrollTop).toBe(0);

  await overlay.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });

  await expect
    .poll(async () => overlay.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);

  await expect(page.getByRole("button", { name: "Restart Match" })).toBeVisible();
  await page.getByRole("button", { name: "Restart Match" }).click();
  await expect(page.getByText("Status: Idle")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("landing-hero")).toBeVisible();

  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});


test("halftime auto-resets, swaps directions, and gives the second-half kickoff to Team Two", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  const firstHalfSnapshot = await harness.getMatchSnapshot(page);
  expect(firstHalfSnapshot.currentHalf).toBe(1);
  expect(firstHalfSnapshot.teamAttackDirections).toEqual({
    teamOne: -1,
    teamTwo: 1,
  });
  expect(firstHalfSnapshot.goalAssignments).toEqual({
    negativeZ: "teamOne",
    positiveZ: "teamTwo",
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
      snapshot.currentHalf === 2 &&
      snapshot.teamAttackDirections.teamOne === 1 &&
      snapshot.teamAttackDirections.teamTwo === -1 &&
      snapshot.goalAssignments.negativeZ === "teamTwo" &&
      snapshot.goalAssignments.positiveZ === "teamOne" &&
      snapshot.lastKickoff?.teamId === "teamTwo"
    );
  });

  const halftimeSnapshot = await harness.getMatchSnapshot(page);
  expect(halftimeSnapshot.playerStates.player_one.position[2]).toBeLessThan(0);
  expect(halftimeSnapshot.lastKickoff?.takerId).toBe("opponent_one");
});

test("halftime can be skipped after the overlay appears without breaking the second-half kickoff", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.setMatchTimeLeft(page, 60);

  await expect(page.locator(".status-label")).toHaveText("Status: Halftime");
  await expect(page.getByTestId("halftime-overlay")).toBeVisible();
  await expect(page.getByTestId("skip-halftime-button")).toBeEnabled({ timeout: 2_000 });
  await expect.poll(async () => getTopmostTestIdAtCenter(page, "skip-halftime-button")).toBe(
    "skip-halftime-button"
  );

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
      snapshot.halftimeState.skipped === true &&
      snapshot.goalAssignments.negativeZ === "teamTwo" &&
      snapshot.lastKickoff?.teamId === "teamTwo"
    );
  });

  const halftimeSnapshot = await harness.getMatchSnapshot(page);
  expect(halftimeSnapshot.lastKickoff?.takerId).toBe("opponent_one");
});

test("a post-halftime physical positive-Z goal credits Team One after the side swap", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.setMatchTimeLeft(page, 60);

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      snapshot.currentHalf === 2 &&
      snapshot.goalAssignments.positiveZ === "teamOne" &&
      snapshot.gameState === "in_play"
    );
  });

  await harness.triggerPhysicalGoal(page, "positiveZ");

  await expect(page.getByTestId("score-team-one")).toHaveText("1");
  await expect(page.getByTestId("score-team-two")).toHaveText("0");
  await expect(page.getByTestId("match-event-banner")).toHaveText(
    `${harness.PUBLIC_GAME_CONFIG.teams.teamOne.name.toUpperCase()} GOAL`
  );
  await expect(page.getByTestId("event-ticker")).toContainText(
    `${harness.PUBLIC_GAME_CONFIG.teams.teamOne.name} goal`
  );
});


test("team two attack scenario creates a shot quickly from the staged attack", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.openOptionsPanel(page);
  await page.getByRole("button", { name: "Hard" }).click();
  await harness.setRangeControlValue(page, "AI Pace", 1.15);
  await harness.stageScenario(page, "teamTwoAttack");

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.possessionState?.teamId === "teamTwo";
  });

  await page.waitForFunction(
    () => {
      const soccerWindow = window as Window & {
        __SOCCER_TEST_API__: {
          getSnapshot: () => harness.MatchSnapshot;
        };
      };
      const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
      return (
        snapshot.pendingBallAction?.type === "shot" ||
        Object.values(snapshot.outfieldAiStates).some((state) => state.mode === "shoot") ||
        snapshot.eventTimeline.some(
          (event) => event.type === "shot" && event.teamId === "teamTwo"
        )
      );
    },
    undefined,
    { timeout: 4_000 }
  );

  await page.waitForFunction(
    () => {
      const soccerWindow = window as Window & {
        __SOCCER_TEST_API__: {
          getSnapshot: () => harness.MatchSnapshot;
        };
      };
      const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
      return snapshot.eventTimeline.some(
        (event) => event.type === "shot" && event.teamId === "teamTwo"
      );
    },
    undefined,
    { timeout: 4_000 }
  );

  const finalSnapshot = await harness.getMatchSnapshot(page);
  expect(
    finalSnapshot.eventTimeline.some(
      (event) => event.type === "shot" && event.teamId === "teamTwo"
    )
  ).toBe(true);
});

test("team two press scenario closes down team one and forces a contest or turnover", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.openOptionsPanel(page);
  await page.getByRole("button", { name: "Hard" }).click();
  await harness.setRangeControlValue(page, "AI Pace", 1.15);
  await harness.stageScenarioUntil(
    page,
    "teamTwoPress",
    () => {
      const soccerWindow = window as Window & {
        __SOCCER_TEST_API__: {
          getSnapshot: () => harness.MatchSnapshot;
        };
      };
      const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
      const aiStates = Object.values(snapshot.outfieldAiStates);
      const activePressShape =
        aiStates.some(
          (state) => state.assignment === "primary_press" && state.mode === "press"
        ) && aiStates.some((state) => state.assignment === "secondary_cover");
      return (
        activePressShape ||
        snapshot.possessionState?.teamId === "teamTwo" ||
        (snapshot.ballSnapshot?.mode === "loose" &&
          aiStates.some((state) => state.phase === "press" || state.phase === "attack")) ||
        snapshot.eventTimeline.some(
          (event) => event.type === "possession" && event.teamId === "teamTwo"
        )
      );
    },
    8_000
  );

  const finalSnapshot = await harness.getMatchSnapshot(page);
  const finalAiStates = Object.values(finalSnapshot.outfieldAiStates);
  expect(
    (finalAiStates.some(
      (state) => state.assignment === "primary_press" && state.mode === "press"
    ) &&
      finalAiStates.some((state) => state.assignment === "secondary_cover")) ||
      finalSnapshot.possessionState?.teamId === "teamTwo" ||
      finalSnapshot.ballSnapshot?.mode === "loose" ||
      finalSnapshot.eventTimeline.some(
        (event) => event.type === "possession" && event.teamId === "teamTwo"
      )
  ).toBe(true);
});

test("team two tackle scenario lets team one knock the ball loose with F", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.openOptionsPanel(page);
  await page.getByRole("button", { name: "Easy" }).click();
  await harness.setRangeControlValue(page, "AI Pace", 0.6);
  await harness.blurEditableActiveElement(page);
  await harness.stageScenarioUntil(
    page,
    "teamTwoTackle",
    () => {
      const soccerWindow = window as Window & {
        __SOCCER_TEST_API__: {
          getSnapshot: () => harness.MatchSnapshot;
        };
      };
      const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
      return (
        snapshot.gameState === "in_play" &&
        snapshot.activePlayerId === "player_one" &&
        snapshot.possessionState?.teamId === "teamTwo" &&
        snapshot.possessionState?.playerId === "opponent_one" &&
        snapshot.playerStates.player_one.position &&
        snapshot.playerStates.opponent_one.position
      );
    },
    6_000
  );

  await expect
    .poll(async () =>
      page.evaluate(() => {
        const activeElement = document.activeElement;
        if (!(activeElement instanceof HTMLElement)) {
          return false;
        }

        const tagName = activeElement.tagName.toLowerCase();
        return tagName === "input" || tagName === "select" || tagName === "textarea";
      })
    )
    .toBe(false);

  await harness.triggerTackle(page);

  await expect
    .poll(
      async () => {
        const snapshot = await harness.getMatchSnapshot(page);
        return (
          snapshot.possessionState === null ||
          snapshot.ballSnapshot?.mode === "released" ||
          snapshot.ballSnapshot?.mode === "loose"
        );
      },
      {
        timeout: 6_000,
        intervals: [50, 100, 150, 250, 500],
      }
    )
    .toBe(true);
});

test("sideline out-of-bounds awards a throw-in to the other team and resumes play", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.triggerOutOfBounds(page, {
    position: [74, 1, 14],
    velocity: [0, 0, 0],
    mode: "released",
    possession: null,
    lastTouch: {
      teamId: "teamOne",
      playerId: "player_one",
    },
  });

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.pendingRestart?.type === "throw_in";
  });

  const stagedRestart = await harness.getMatchSnapshot(page);
  expect(stagedRestart.pendingRestart?.teamId).toBe("teamTwo");
  expect(["staged", "launched", "completed"]).toContain(stagedRestart.pendingRestart?.status);

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return (
      (snapshot.pendingRestart?.status === "completed" && snapshot.gameState === "in_play") ||
      (snapshot.gameState === "in_play" &&
        snapshot.eventTimeline.some((event) => event.type === "throw_in"))
    );
  });

  const finalSnapshot = await harness.getMatchSnapshot(page);
  expect(finalSnapshot.eventTimeline.some((event) => event.type === "throw_in")).toBe(true);
});

test("goal-line exits classify as goal kicks for the defending team", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.triggerOutOfBounds(page, {
    position: [8, 1, 88],
    velocity: [0, 0, 0],
    mode: "released",
    possession: null,
    lastTouch: {
      teamId: "teamTwo",
      playerId: "opponent_one",
    },
  });

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.pendingRestart?.type === "goal_kick";
  });

  const snapshot = await harness.getMatchSnapshot(page);
  expect(snapshot.pendingRestart?.teamId).toBe("teamOne");
  expect(snapshot.pendingRestart?.spotPosition[2]).toBeGreaterThan(0);
});

test("goal-line exits classify as corners when defenders touch last", async ({ page }) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.triggerOutOfBounds(page, {
    position: [-10, 1, -88],
    velocity: [0, 0, 0],
    mode: "released",
    possession: null,
    lastTouch: {
      teamId: "teamTwo",
      playerId: "opponent_one",
    },
  });

  await page.waitForFunction(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => harness.MatchSnapshot;
      };
    };
    const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
    return snapshot.pendingRestart?.type === "corner_kick";
  });

  const snapshot = await harness.getMatchSnapshot(page);
  expect(snapshot.pendingRestart?.teamId).toBe("teamOne");
  expect(snapshot.pendingRestart?.spotPosition[0]).toBeLessThan(0);
  expect(snapshot.pendingRestart?.spotPosition[2]).toBeLessThan(0);
});

test("targeted passes from the offside scenario award an offside free kick to Team Two", async ({
  page,
}) => {
  await harness.enableSoccerE2EHarness(page);
  await page.goto("/");
  await harness.waitForSoccerTestApi(page);
  await harness.startMatchAndSkipIntro(page);

  await harness.stageScenarioUntil(
    page,
    "teamOneOffsidePass",
    () => {
      const soccerWindow = window as Window & {
        __SOCCER_TEST_API__: {
          getSnapshot: () => harness.MatchSnapshot;
          triggerPlayerPass: () => void;
        };
      };
      const snapshot = soccerWindow.__SOCCER_TEST_API__.getSnapshot();
      if (snapshot.pendingRestart?.type === "offside_free_kick") {
        return true;
      }

      const ready =
        snapshot.activePlayerId === "player_one" &&
        snapshot.possessionState?.teamId === "teamOne" &&
        snapshot.possessionState?.playerId === "player_one";
      if (ready && snapshot.pendingBallAction === null) {
        soccerWindow.__SOCCER_TEST_API__.triggerPlayerPass();
      }
      return false;
    },
    8_000
  );

  await harness.waitForMatchState(page, ["restart"]);
  await expect(page.locator(".status-label")).toHaveText("Status: Restart");
  await expect(page.getByTestId("match-event-banner")).toHaveText("OFFSIDE");

  const snapshot = await harness.getMatchSnapshot(page);
  expect(snapshot.pendingBallAction).toBeNull();
  expect(snapshot.pendingRestart?.teamId).toBe("teamTwo");
  expect(snapshot.pendingRestart?.status).toBe("staged");
  expect(
    snapshot.eventTimeline.some((event) => event.type === "offside" && event.teamId === "teamTwo")
  ).toBe(true);
});
});


