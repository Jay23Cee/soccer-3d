import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import useMobileTutorial from "./useMobileTutorial";

const MOBILE_TUTORIAL_STORAGE_KEY = "soccer-3d-mobile-controls-tutorial-dismissed";

function MobileTutorialHarness({ isMobileInteractionMode = false, matchStarted = false }) {
  const {
    dismissMobileTutorial,
    mobileTutorialDismissed,
    mobileTutorialOpen,
    openMobileTutorial,
  } = useMobileTutorial({
    isMobileInteractionMode,
    matchStarted,
  });

  return (
    <div>
      <span data-testid="dismissed">{mobileTutorialDismissed ? "dismissed" : "active"}</span>
      <span data-testid="open">{mobileTutorialOpen ? "open" : "closed"}</span>
      <button onClick={dismissMobileTutorial} type="button">
        dismiss
      </button>
      <button onClick={openMobileTutorial} type="button">
        open
      </button>
    </div>
  );
}

describe("useMobileTutorial", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("opens the tutorial for the first mobile match and persists dismissal", async () => {
    const { rerender } = render(
      <MobileTutorialHarness isMobileInteractionMode={false} matchStarted={false} />
    );

    expect(screen.getByTestId("open")).toHaveTextContent("closed");
    expect(screen.getByTestId("dismissed")).toHaveTextContent("active");

    rerender(<MobileTutorialHarness isMobileInteractionMode matchStarted />);

    await waitFor(() => {
      expect(screen.getByTestId("open")).toHaveTextContent("open");
    });

    fireEvent.click(screen.getByRole("button", { name: "dismiss" }));

    expect(screen.getByTestId("dismissed")).toHaveTextContent("dismissed");
    expect(screen.getByTestId("open")).toHaveTextContent("closed");
    expect(window.localStorage.getItem(MOBILE_TUTORIAL_STORAGE_KEY)).toBe("true");
  });

  test("allows manually reopening the tutorial after dismissal", async () => {
    render(<MobileTutorialHarness isMobileInteractionMode matchStarted />);

    await waitFor(() => {
      expect(screen.getByTestId("open")).toHaveTextContent("open");
    });

    fireEvent.click(screen.getByRole("button", { name: "dismiss" }));
    fireEvent.click(screen.getByRole("button", { name: "open" }));

    expect(screen.getByTestId("dismissed")).toHaveTextContent("dismissed");
    expect(screen.getByTestId("open")).toHaveTextContent("open");
  });

  test("ignores storage failures while keeping the tutorial usable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    render(<MobileTutorialHarness isMobileInteractionMode matchStarted />);

    await waitFor(() => {
      expect(screen.getByTestId("dismissed")).toHaveTextContent("active");
      expect(screen.getByTestId("open")).toHaveTextContent("open");
    });
  });
});
