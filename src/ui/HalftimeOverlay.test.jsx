import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import HalftimeOverlay from "./HalftimeOverlay";

function buildProps(overrides = {}) {
  return {
    canSkip: true,
    matchStats: {
      possession: {
        teamOne: 0.52,
      },
      shots: {
        teamOne: 5,
        teamTwo: 3,
      },
    },
    onSkip: vi.fn(),
    skipLabel: "Skip Halftime",
    teamOne: {
      shortName: "BRA",
    },
    teamOneScore: 1,
    teamTwo: {
      shortName: "ARG",
    },
    teamTwoScore: 0,
    ...overrides,
  };
}

describe("HalftimeOverlay", () => {
  test("uses the provided skip label when halftime can be skipped", () => {
    render(<HalftimeOverlay {...buildProps()} />);

    expect(screen.getByTestId("skip-halftime-button")).toHaveTextContent("Skip Halftime");
  });

  test("falls back to the startup copy before skip is available", () => {
    render(<HalftimeOverlay {...buildProps({ canSkip: false })} />);

    expect(screen.getByTestId("skip-halftime-button")).toHaveTextContent("Halftime Starting...");
  });
});
