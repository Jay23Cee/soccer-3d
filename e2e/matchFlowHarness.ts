import { expect, test } from "@playwright/test";
import { loadEnv } from "vite";
import { PLAYER_PROFILES } from "../src/config/gameConfig";
import { createPublicGameConfig } from "../src/config/publicGameConfig";

const PUBLIC_GAME_CONFIG = createPublicGameConfig(loadEnv("e2e", process.cwd(), ""));
const playerProfilesHarness = PLAYER_PROFILES;
const publicGameConfigHarness = PUBLIC_GAME_CONFIG;

type TeamGoalId = "teamOne" | "teamTwo";
type GoalSide = "negativeZ" | "positiveZ";

type MatchSnapshot = {
  currentHalf: number;
  runtimePolicy: {
    interactionMode: string;
    formFactor: string;
    inputSource: string;
    hudMode: string;
    controlPolicy: string;
    cameraPolicy: string;
    safeAreaMode: string;
    mobileControlsEnabled: boolean;
    inputModeOverride: string;
    viewportWidth: number;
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

async function startMatchAndSkipIntro(page) {
  await clickLandingStartMatch(page);
  await dismissMobileTutorial(page);
  await expect(page.getByText("Status: Pre-match Intro")).toBeVisible({ timeout: 15_000 });
  await skipIntroIfVisible(page);

  await expect(page.getByText("Status: In Play")).toBeVisible({ timeout: 20_000 });
}

async function openOptionsPanel(page) {
  const optionsButton = page.getByRole("button", { name: /^(Options|Menu)$/ });
  const isExpanded = await optionsButton.getAttribute("aria-expanded");
  if (isExpanded !== "true") {
    await optionsButton.click();
  }
}

async function openMatchSetup(page) {
  await clickLandingHubButton(page, "Match Setup");
}

async function clickLandingStartMatch(page) {
  await clickLandingHubButton(page, "Press Start");
}

async function clickLandingHubButton(page, name: string) {
  await page.getByRole("button", { name }).click({ force: true });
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
  await openMatchSetup(page);

  const advancedDetails = page.locator("details.landing-mobile-advanced");
  if ((await advancedDetails.count()) > 0) {
    await advancedDetails.first().evaluate((element) => {
      (element as HTMLDetailsElement).open = true;
    });
  }

  const inputMode = page.getByLabel("Input Mode");
  await inputMode.selectOption("mobile", { force: true });
  await expect(inputMode).toHaveValue("mobile");
}

async function dismissMobileTutorial(page) {
  const tutorial = page.getByTestId("mobile-tutorial");
  const tutorialButton = tutorial.getByRole("button", { name: "Start Playing" });
  const visible = await tutorialButton.isVisible({ timeout: 4_000 }).catch(() => false);
  if (visible) {
    await tutorialButton.evaluate((element) => {
      (element as HTMLButtonElement).click();
    });
    await expect(tutorial).toHaveCount(0, { timeout: 5_000 });
  }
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
  await page.locator(".mobile-sheet-toggle").evaluate((element) => {
    (element as HTMLButtonElement).click();
  });
}

async function holdPointerButton(page, testId: string, durationMs = 250) {
  const button = page.getByTestId(testId);
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  const clientX = box!.x + box!.width / 2;
  const clientY = box!.y + box!.height / 2;

  await button.dispatchEvent("pointerdown", {
    bubbles: true,
    clientX,
    clientY,
    isPrimary: true,
    pointerId: 11,
    pointerType: "touch",
  });
  await page.waitForTimeout(durationMs);
  await button.dispatchEvent("pointerup", {
    bubbles: true,
    clientX,
    clientY,
    isPrimary: true,
    pointerId: 11,
    pointerType: "touch",
  });
}

async function dragMobileJoystick(page, deltaX: number, deltaY: number, holdMs = 250) {
  const joystick = page.getByTestId("mobile-joystick");
  const box = await joystick.boundingBox();
  expect(box).not.toBeNull();
  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;
  const endX = startX + deltaX;
  const endY = startY + deltaY;

  await joystick.dispatchEvent("pointerdown", {
    bubbles: true,
    clientX: startX,
    clientY: startY,
    isPrimary: true,
    pointerId: 7,
    pointerType: "touch",
  });
  await joystick.dispatchEvent("pointermove", {
    bubbles: true,
    clientX: endX,
    clientY: endY,
    isPrimary: true,
    pointerId: 7,
    pointerType: "touch",
  });
  await page.waitForTimeout(holdMs);
  await joystick.dispatchEvent("pointerup", {
    bubbles: true,
    clientX: endX,
    clientY: endY,
    isPrimary: true,
    pointerId: 7,
    pointerType: "touch",
  });
}

export {
  publicGameConfigHarness as PUBLIC_GAME_CONFIG,
  playerProfilesHarness as PLAYER_PROFILES,
  clickLandingHubButton,
  clickLandingStartMatch,
  dismissMobileTutorial,
  dragMobileJoystick,
  enableSoccerE2EHarness,
  forceMobileInputMode,
  getMatchSnapshot,
  holdPointerButton,
  openMatchSetup,
  openOptionsPanel,
  openMobileMenu,
  skipIntroIfVisible,
  stageScenario,
  stageScenarioUntil,
  startMatchAndSkipIntro,
  triggerGoal,
  triggerOutOfBounds,
  triggerPhysicalGoal,
  triggerPlayerPass,
  waitForSoccerTestApi,
  setMatchTimeLeft,
};

export type { GoalSide, MatchSnapshot, TeamGoalId };

