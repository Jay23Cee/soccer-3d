import { expect, test } from "@playwright/test";
import { loadEnv } from "vite";
import { PLAYER_PROFILES } from "../src/config/gameConfig";
import { createPublicGameConfig } from "../src/config/publicGameConfig";

const PUBLIC_GAME_CONFIG = createPublicGameConfig(loadEnv("e2e", process.cwd(), ""));
const playerProfilesHarness = PLAYER_PROFILES;
const publicGameConfigHarness = PUBLIC_GAME_CONFIG;
const MOBILE_TUTORIAL_STORAGE_KEY = "soccer-3d-mobile-controls-tutorial-dismissed";

type TeamGoalId = "teamOne" | "teamTwo";
type GoalSide = "negativeZ" | "positiveZ";

type MatchSnapshot = {
  currentHalf: number;
  runtimePolicy: {
    interactionMode: string;
    formFactor: string;
    orientation: string;
    inputSource: string;
    hudMode: string;
    controlPolicy: string;
    cameraPolicy: string;
    safeAreaMode: string;
    mobileControlsEnabled: boolean;
    inputModeOverride: string;
    viewportWidth: number;
    viewportHeight: number;
    coarsePointer: boolean;
    anyCoarsePointer: boolean;
    hasTouch: boolean;
  };
  teamAttackDirections: {
    teamOne: number;
    teamTwo: number;
  };
  goalAssignments: {
    negativeZ: TeamGoalId;
    positiveZ: TeamGoalId;
  };
  gameState: string;
  activeCameraMode: string;
  cameraSelectionLocked: boolean;
  halftimeState: {
    active: boolean;
    canSkip: boolean;
    skipped: boolean;
    secondHalfSetupPending: boolean;
    replayCutoverTriggered: boolean;
  };
  replayState: {
    mode: string;
    isPlaying: boolean;
    canSkip: boolean;
    eventType: string | null;
    eventId: string | null;
    currentPlaybackIndex: number;
    totalPlaybackFrames: number;
    source: "live" | "highlights" | null;
    playlistIndex: number;
    playlistLength: number;
  };
  archivedReplayCount: number;
  replayBufferedFrameCount: number;
  mobileControlsEnabled: boolean;
  score: {
    teamOne: number;
    teamTwo: number;
  };
  activePlayerId: string;
  possessionState: {
    teamId: string;
    playerId: string;
  } | null;
  ballSnapshot: {
    timestampMs: number;
    position: number[];
    velocity: number[];
    mode: string;
    possession: {
      teamId: string;
      playerId: string;
    } | null;
  } | null;
  pendingBallAction: {
    id: string;
    type: string;
    actorId: string;
    targetPlayerId: string | null;
  } | null;
  pendingRestart: {
    id: string;
    type: string;
    teamId: string;
    takerId: string;
    receiverId: string;
    spotPosition: number[];
    receiverPosition: number[] | null;
    delayMs: number;
    commandId: string | null;
    status: string;
    progress?: number;
  } | null;
  eventTimeline: Array<{
    id: string;
    type: string;
    teamId: string | null;
  }>;
  lastKickoff: {
    id: string;
    commandId: string | null;
    teamId: string;
    takerId: string;
    receiverId: string;
    status: string;
  } | null;
  outfieldAiStates: Record<
    string,
    {
      mode: string;
      assignment: string | null;
      targetPlayerId: string | null;
      phase: string;
      targetPosition: number[] | null;
    }
  >;
  playerStates: Record<
    string,
    {
      position: number[];
      rotation: number[];
    }
  >;
};

async function gotoLanding(page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const landingMenuBody = page.getByTestId("landing-menu-body");
  const startMatchButton = page.getByRole("button", { name: "Start Match" });
  const menuVisible = await landingMenuBody.isVisible({ timeout: 2_000 }).catch(() => false);
  if (menuVisible || (await startMatchButton.isVisible({ timeout: 500 }).catch(() => false))) {
    await expect(startMatchButton).toBeVisible();
    await expect(page.getByRole("button", { name: "Back to Title" })).toBeVisible();
    await page.waitForTimeout(150);
    return;
  }

  await expect(page.getByTestId("landing-hero")).toBeVisible();
  await expect(page.getByRole("button", { name: "Press Start" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Match Setup" })).toBeVisible();
  await page.waitForTimeout(150);
}

async function enableSoccerE2EHarness(page) {
  await page.addInitScript(() => {
    const soccerWindow = window as Window & { __SOCCER_E2E__?: boolean };
    soccerWindow.__SOCCER_E2E__ = true;
  });
}

async function waitForSoccerTestApi(page) {
  await page.waitForFunction(() => {
    const soccerWindow = window as Window & { __SOCCER_TEST_API__?: unknown };
    return Boolean(soccerWindow.__SOCCER_TEST_API__);
  });
}

async function hasSoccerTestApiMethod(page, methodName: string) {
  return page.evaluate((nextMethodName) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__?: Record<string, unknown>;
    };
    return typeof soccerWindow.__SOCCER_TEST_API__?.[nextMethodName] === "function";
  }, methodName);
}

async function getMatchSnapshot(page): Promise<MatchSnapshot> {
  return page.evaluate(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        getSnapshot: () => MatchSnapshot;
      };
    };
    return soccerWindow.__SOCCER_TEST_API__.getSnapshot();
  });
}

async function triggerGoal(page, goalId: TeamGoalId) {
  await page.evaluate((nextGoalId) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        triggerGoal: (goalId: TeamGoalId) => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.triggerGoal(nextGoalId);
  }, goalId);
}

async function triggerPhysicalGoal(page, goalSide: GoalSide) {
  await page.evaluate((nextGoalSide) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        triggerPhysicalGoal: (goalSide: GoalSide) => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.triggerPhysicalGoal(nextGoalSide);
  }, goalSide);
}

async function triggerPlayerPass(page) {
  await page.evaluate(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        triggerPlayerPass: () => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.triggerPlayerPass();
  });
}

async function startShotCharge(page) {
  await page.evaluate(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        startShotCharge: () => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.startShotCharge();
  });
}

async function releaseShotCharge(page) {
  await page.evaluate(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        releaseShotCharge: () => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.releaseShotCharge();
  });
}

async function triggerShotCharge(page, durationMs = 450) {
  await startShotCharge(page);
  await page.waitForTimeout(durationMs);
  await releaseShotCharge(page);
}

async function triggerTackle(page) {
  await page.evaluate(() => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        triggerTackle: () => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.triggerTackle();
  });
}

async function setMatchTimeLeft(page, seconds: number) {
  await page.evaluate((nextTimeLeft) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        setTimeLeft: (seconds: number) => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.setTimeLeft(nextTimeLeft);
  }, seconds);
}

async function setInputModeOverride(page, nextInputModeOverride: string) {
  await page.evaluate((nextMode) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        setInputModeOverride: (inputModeOverride: string) => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.setInputModeOverride(nextMode);
  }, nextInputModeOverride);
}

async function setLandingScreen(page, nextLandingScreen: "title" | "menu") {
  await page.evaluate((nextScreen) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        setLandingScreen: (landingScreen: "title" | "menu") => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.setLandingScreen(nextScreen);
  }, nextLandingScreen);
}

async function stageScenario(
  page,
  scenarioName:
    | "teamTwoAttack"
    | "teamTwoPress"
    | "teamTwoTackle"
    | "teamOneCarry"
    | "teamOneOffsidePass"
    | "teamOneKeeperCatch"
) {
  await page.evaluate((nextScenarioName) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        stageScenario: (scenarioName: string) => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.stageScenario(nextScenarioName);
  }, scenarioName);
}

async function stageScenarioUntil(page, scenarioName, predicate, timeoutMs = 6_000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await stageScenario(page, scenarioName);

    const settled = await page
      .waitForFunction(predicate, undefined, { timeout: 1_500 })
      .then(() => true)
      .catch(() => false);
    if (settled) {
      return;
    }

    await page.waitForTimeout(150);
  }

  await page.waitForFunction(predicate, undefined, { timeout: 1_500 });
}

async function triggerOutOfBounds(
  page,
  outOfBoundsSnapshot: {
    position: number[];
    velocity?: number[];
    mode?: string;
    possession?: { teamId: string; playerId: string } | null;
    lastTouch?: { teamId: string; playerId: string } | null;
  }
) {
  await page.evaluate((nextOutOfBoundsSnapshot) => {
    const soccerWindow = window as Window & {
      __SOCCER_TEST_API__: {
        triggerOutOfBounds: (snapshot: typeof nextOutOfBoundsSnapshot) => void;
      };
    };
    soccerWindow.__SOCCER_TEST_API__.triggerOutOfBounds(nextOutOfBoundsSnapshot);
  }, outOfBoundsSnapshot);
}

async function waitForMatchState(page, expectedStates: string[], timeoutMs = 20_000) {
  await page.waitForFunction(
    (nextExpectedStates) => {
      const soccerWindow = window as Window & {
        __SOCCER_TEST_API__?: {
          getSnapshot?: () => { gameState?: string };
        };
      };
      const snapshotGameState = soccerWindow.__SOCCER_TEST_API__?.getSnapshot?.().gameState;
      if (snapshotGameState && nextExpectedStates.includes(snapshotGameState)) {
        return true;
      }

      const bodyText = document.body?.textContent || "";
      return nextExpectedStates.some((state) => {
        if (state === "intro") {
          return bodyText.includes("Status: Pre-match Intro");
        }

        if (state === "in_play") {
          return bodyText.includes("Status: In Play");
        }

        if (state === "paused") {
          return bodyText.includes("Status: Paused") || bodyText.includes("Status: Match Paused");
        }

        if (state === "halftime") {
          return bodyText.includes("Status: Halftime");
        }

        if (state === "goal_scored") {
          return bodyText.includes("Status: Goal Scored");
        }

        if (state === "restart") {
          return bodyText.includes("Status: Restart");
        }

        if (state === "ended") {
          return bodyText.includes("Status: Match Ended");
        }

        if (state === "idle") {
          return bodyText.includes("Status: Idle");
        }

        return false;
      });
    },
    expectedStates,
    { timeout: timeoutMs }
  );
}

async function waitForMatchIntro(page, timeoutMs = 15_000) {
  await waitForMatchState(page, ["intro"], timeoutMs);
}

async function waitForMatchInPlay(page, timeoutMs = 20_000) {
  await waitForMatchState(page, ["in_play"], timeoutMs);
}

async function startMatchAndSkipIntro(page) {
  let matchStarted = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await clickLandingStartMatch(page);
    await dismissMobileTutorial(page);
    matchStarted = await waitForMatchState(page, ["intro", "in_play"], 5_000)
      .then(() => true)
      .catch(() => false);

    if (matchStarted) {
      break;
    }
  }

  expect(matchStarted).toBe(true);
  await dismissMobileTutorial(page);
  await skipIntroIfVisible(page);
  await waitForMatchInPlay(page);
  await dismissMobileTutorial(page);
}

async function openOptionsPanel(page) {
  const mobileMenuButton = page.getByTestId("mobile-menu-button");
  const hasVisibleMobileMenuButton =
    (await mobileMenuButton.count()) > 0 &&
    (await mobileMenuButton.isVisible({ timeout: 500 }).catch(() => false));
  if (hasVisibleMobileMenuButton) {
    await openMobileMenu(page);
    return;
  }

  const optionsButton = page.getByRole("button", { name: "Options" }).first();
  const isExpanded = await optionsButton.getAttribute("aria-expanded");
  if (isExpanded !== "true") {
    await optionsButton.click();
  }
}

async function openMatchSetup(page) {
  const startMatchButton = page.getByRole("button", { name: "Start Match" });

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const alreadyOpen = (await startMatchButton.count()) > 0;
    if (alreadyOpen) {
      return;
    }

    const menuButton = await getVisibleButton(page, "Match Setup");
    const canOpenFromTitle = await menuButton.isVisible({ timeout: 500 }).catch(() => false);
    if (canOpenFromTitle) {
      const dispatched = await menuButton
        .dispatchEvent("click")
        .then(() => true)
        .catch(() => false);
      if (!dispatched) {
        if (attempt < 5) {
          await page.waitForTimeout(150);
        }
        continue;
      }

      const opened = (await startMatchButton.count()) > 0;
      if (opened) {
        return;
      }
    }

    if (attempt < 5) {
      await page.waitForTimeout(150);
    }
  }

  await expect(startMatchButton).toHaveCount(1);
}

async function clickLandingStartMatch(page) {
  const setupStartButton = page.getByRole("button", { name: "Start Match" });
  if ((await setupStartButton.count()) > 0) {
    await clickLandingHubButton(page, "Start Match");
    return;
  }

  await clickLandingHubButton(page, "Press Start");
}

async function getVisibleButton(page, name: string) {
  const buttons = page.getByRole("button", { name });
  const buttonCount = await buttons.count();

  for (let index = 0; index < buttonCount; index += 1) {
    const candidate = buttons.nth(index);
    const visible = await candidate.isVisible({ timeout: 500 }).catch(() => false);
    if (visible) {
      return candidate;
    }
  }

  return buttons.first();
}

async function clickLandingHubButton(page, name: string) {
  const button = await getVisibleButton(page, name);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const visible = await button.isVisible({ timeout: 2_000 }).catch(() => false);
    if (!visible) {
      if (attempt < 2) {
        await page.waitForTimeout(150);
        continue;
      }
      break;
    }

    const dispatched = await button
      .dispatchEvent("click")
      .then(() => true)
      .catch(() => false);
    if (dispatched) {
      return;
    }

    const evaluated = await button
      .evaluate((element) => {
        (element as HTMLButtonElement).click();
      })
      .then(() => true)
      .catch(() => false);
    if (evaluated) {
      return;
    }

    if (attempt < 2) {
      await page.waitForTimeout(150);
    }
  }

  await expect(button).toBeVisible();
  await button.dispatchEvent("click");
}

async function setRangeControlValue(page, label: string, value: number) {
  await page.getByLabel(label).evaluate((element, nextValue) => {
    const input = element as HTMLInputElement;
    input.value = String(nextValue);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}

async function blurEditableActiveElement(page) {
  await page.evaluate(() => {
    const activeElement = document.activeElement;
    if (!(activeElement instanceof HTMLElement)) {
      return;
    }

    const tagName = activeElement.tagName.toLowerCase();
    if (tagName === "input" || tagName === "select" || tagName === "textarea") {
      activeElement.blur();
    }
  });
}

async function forceMobileInputMode(page) {
  const canOpenMenuViaTestApi = await hasSoccerTestApiMethod(page, "setLandingScreen");
  const inputMode = page.getByLabel("Input Mode");

  if (canOpenMenuViaTestApi) {
    await setLandingScreen(page, "menu");
    await page.waitForFunction(() => {
      return Boolean(document.querySelector('[aria-label="Input Mode"]'));
    });
  } else if ((await inputMode.count()) === 0) {
    await openMatchSetup(page);
  }

  const advancedDetails = page.locator("details.landing-mobile-advanced");
  if ((await advancedDetails.count()) > 0) {
    await advancedDetails.first().evaluate((element) => {
      (element as HTMLDetailsElement).open = true;
    });
  }

  await inputMode.selectOption("mobile", { force: true });
  await expect(inputMode).toHaveValue("mobile");

  const canReadSnapshots = await hasSoccerTestApiMethod(page, "getSnapshot");
  if (canReadSnapshots) {
    await expect
      .poll(async () => {
        const snapshot = await getMatchSnapshot(page);
        return `${snapshot.runtimePolicy.inputModeOverride}:${snapshot.runtimePolicy.interactionMode}`;
      })
      .toBe("mobile:mobile");
  }
}

async function dismissMobileTutorial(page) {
  const tutorial = page.getByTestId("mobile-tutorial");
  const tutorialButton = tutorial.getByRole("button", { name: "Start Playing" });

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const tutorialVisible = await tutorial.isVisible({ timeout: 500 }).catch(() => false);
    if (!tutorialVisible) {
      return false;
    }

    const visible = await tutorialButton.isVisible({ timeout: 1_000 }).catch(() => false);
    if (visible) {
      const clicked = await tutorialButton
        .click({ force: true, timeout: 2_000 })
        .then(() => true)
        .catch(() => false);
      if (!clicked) {
        await tutorialButton.evaluate((element) => {
          element.click();
        }).catch(() => {});
      }

      const dismissed = await tutorial
        .waitFor({ state: "hidden", timeout: 5_000 })
        .then(() => true)
        .catch(() => false);
      if (dismissed) {
        return true;
      }
    }

    await page
      .evaluate((storageKey) => {
        try {
          window.localStorage.setItem(storageKey, "true");
        } catch {
          // Ignore storage failures in private or test contexts.
        }

        const tutorialButtonElement = document.querySelector(
          '[data-testid="mobile-tutorial"] button'
        );
        if (tutorialButtonElement instanceof HTMLButtonElement) {
          tutorialButtonElement.click();
        }
      }, MOBILE_TUTORIAL_STORAGE_KEY)
      .catch(() => {});

    const dismissed = await tutorial
      .waitFor({ state: "hidden", timeout: 2_000 })
      .then(() => true)
      .catch(() => false);
    if (dismissed) {
      return true;
    }

    if (attempt < 3) {
      await page.waitForTimeout(150);
    }
  }

  return false;
}

async function skipIntroIfVisible(page) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const skipIntroButton = page.getByRole("button", { name: "Skip Intro" });
    const canSkip = await skipIntroButton
      .isVisible({ timeout: 4_000 })
      .catch(() => false);
    if (!canSkip) {
      return;
    }

    const clicked = await skipIntroButton
      .click({ force: true, timeout: 2_000 })
      .then(() => true)
      .catch(() => false);
    if (clicked) {
      return;
    }

    await page.waitForTimeout(150);
  }
}

async function openMobileMenu(page) {
  const menuButton = page.getByTestId("mobile-menu-button");
  const menuOverlay = page.getByTestId("mobile-menu-overlay");
  const isExpanded = await menuButton.getAttribute("aria-expanded");

  if (isExpanded !== "true") {
    await menuButton.dispatchEvent("click").catch(() => {});
  }

  const overlayVisible = await menuOverlay.isVisible({ timeout: 5_000 }).catch(() => false);
  if (!overlayVisible) {
    await menuButton.dispatchEvent("click").catch(() => {});
    await expect(menuOverlay).toBeVisible();
    return;
  }

  await expect(menuOverlay).toBeVisible();
}

async function closeMobileMenu(page, { resumeIfPossible = true } = {}) {
  const menuOverlay = page.getByTestId("mobile-menu-overlay");
  const overlayVisible = await menuOverlay.isVisible({ timeout: 500 }).catch(() => false);
  if (!overlayVisible) {
    return false;
  }

  if (resumeIfPossible) {
    const resumeButton = menuOverlay.getByRole("button", { name: "Resume Match" });
    if (await resumeButton.isVisible({ timeout: 250 }).catch(() => false)) {
      await resumeButton.dispatchEvent("click").catch(() => {});
      await expect(menuOverlay).toHaveCount(0);
      return true;
    }
  }

  const closeButton = menuOverlay.getByRole("button", { name: "Close" });
  if (await closeButton.isVisible({ timeout: 250 }).catch(() => false)) {
    await closeButton.dispatchEvent("click").catch(() => {});
    await expect(menuOverlay).toHaveCount(0);
    return true;
  }

  const resumeButton = menuOverlay.getByRole("button", { name: "Resume Match" });
  if (await resumeButton.isVisible({ timeout: 250 }).catch(() => false)) {
    await resumeButton.dispatchEvent("click").catch(() => {});
    await expect(menuOverlay).toHaveCount(0);
    return true;
  }

  await page.locator(".mobile-menu-overlay-backdrop").dispatchEvent("click").catch(() => {});
  await expect(menuOverlay).toHaveCount(0);
  return true;
}

async function closeOptionsPanel(page, { resumeIfPossible = true } = {}) {
  const closedMobileMenu = await closeMobileMenu(page, { resumeIfPossible });
  if (closedMobileMenu) {
    return;
  }

  const optionsButton = page.getByRole("button", { name: "Options" }).first();
  const hasOptionsButton = (await optionsButton.count()) > 0;
  if (!hasOptionsButton) {
    return;
  }

  const isExpanded = await optionsButton.getAttribute("aria-expanded");
  if (isExpanded === "true") {
    await optionsButton.click();
  }
}

async function holdPointerButton(page, testId: string, durationMs = 250) {
  const holdState = await beginPointerHold(page, testId, 11);
  await page.waitForTimeout(durationMs);
  await endPointerHold(page, testId, holdState);
}

async function beginPointerHold(page, testId: string, pointerId = 11) {
  const button = page.getByTestId(testId);
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  const clientX = box!.x + box!.width / 2;
  const clientY = box!.y + box!.height / 2;

  await page.mouse.move(clientX, clientY);
  await page.mouse.down();

  return { clientX, clientY, pointerId };
}

async function endPointerHold(
  page,
  testId: string,
  holdState: { clientX: number; clientY: number; pointerId: number }
) {
  await page.mouse.move(holdState.clientX, holdState.clientY);
  await page.mouse.up();
}

async function beginMobileJoystickHold(page, deltaX: number, deltaY: number, pointerId = 7) {
  const joystick = page.getByTestId("mobile-joystick");
  const box = await joystick.boundingBox();
  expect(box).not.toBeNull();
  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;
  const endX = startX + deltaX;
  const endY = startY + deltaY;

  await joystick.dispatchEvent("pointerdown", {
    button: 0,
    buttons: 1,
    bubbles: true,
    clientX: startX,
    clientY: startY,
    isPrimary: true,
    pointerId,
    pointerType: "touch",
  });
  await joystick.dispatchEvent("pointermove", {
    button: 0,
    buttons: 1,
    bubbles: true,
    clientX: endX,
    clientY: endY,
    isPrimary: true,
    pointerId,
    pointerType: "touch",
  });

  return {
    clientX: endX,
    clientY: endY,
    pointerId,
  };
}

async function endMobileJoystickHold(
  page,
  holdState: { clientX: number; clientY: number; pointerId: number }
) {
  const joystick = page.getByTestId("mobile-joystick");

  await joystick.dispatchEvent("pointerup", {
    button: 0,
    buttons: 0,
    bubbles: true,
    clientX: holdState.clientX,
    clientY: holdState.clientY,
    isPrimary: true,
    pointerId: holdState.pointerId,
    pointerType: "touch",
  });
}

async function dragMobileJoystick(page, deltaX: number, deltaY: number, holdMs = 250) {
  const holdState = await beginMobileJoystickHold(page, deltaX, deltaY, 7);
  await page.waitForTimeout(holdMs);
  await endMobileJoystickHold(page, holdState);
}

export {
  publicGameConfigHarness as PUBLIC_GAME_CONFIG,
  playerProfilesHarness as PLAYER_PROFILES,
  beginMobileJoystickHold,
  beginPointerHold,
  blurEditableActiveElement,
  clickLandingHubButton,
  clickLandingStartMatch,
  dismissMobileTutorial,
  dragMobileJoystick,
  endMobileJoystickHold,
  endPointerHold,
  enableSoccerE2EHarness,
  forceMobileInputMode,
  getMatchSnapshot,
  gotoLanding,
  holdPointerButton,
  hasSoccerTestApiMethod,
  closeMobileMenu,
  closeOptionsPanel,
  openMatchSetup,
  openOptionsPanel,
  openMobileMenu,
  setInputModeOverride,
  setLandingScreen,
  setRangeControlValue,
  skipIntroIfVisible,
  stageScenario,
  stageScenarioUntil,
  startMatchAndSkipIntro,
  triggerGoal,
  triggerOutOfBounds,
  triggerShotCharge,
  triggerTackle,
  triggerPhysicalGoal,
  triggerPlayerPass,
  waitForSoccerTestApi,
  waitForMatchState,
  waitForMatchIntro,
  waitForMatchInPlay,
  setMatchTimeLeft,
};

export type { GoalSide, MatchSnapshot, TeamGoalId };

