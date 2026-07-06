import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import MobileControlDock from "./MobileControlDock";

function createMobileControls() {
  return {
    cancelShoot: vi.fn(),
    releaseShoot: vi.fn(),
    setActivePointerCount: vi.fn(),
    setMovementVector: vi.fn(),
    setSprintHeld: vi.fn(),
    startShoot: vi.fn(),
    tapClear: vi.fn(),
    tapPass: vi.fn(),
    tapSwitch: vi.fn(),
    tapTackle: vi.fn(),
  };
}

function buildProps(overrides = {}) {
  return {
    activeProfile: {
      playerId: "player_one",
    },
    controlsEnabled: true,
    disabled: false,
    mobileControls: createMobileControls(),
    mobileControlSettings: {
      controlOpacity: "medium",
      controlSize: "medium",
      joystickMode: "fixed",
      leftHandedMode: false,
      showDebugOverlay: false,
      showLabels: true,
      vibrationEnabled: false,
    },
    possessionState: {
      playerId: "player_one",
      teamId: "teamOne",
    },
    replayState: {
      isPlaying: false,
    },
    shotMeterState: {
      isCharging: false,
    },
    ...overrides,
  };
}

function mockJoystickLayout(element) {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    bottom: 200,
    height: 200,
    left: 0,
    right: 200,
    toJSON: () => ({}),
    top: 0,
    width: 200,
    x: 0,
    y: 0,
  });
}

describe("MobileControlDock", () => {
  test("preserves and restores a held joystick direction across a temporary disabled state", () => {
    const mobileControls = createMobileControls();
    const props = buildProps({ mobileControls });
    const { rerender } = render(<MobileControlDock {...props} />);
    const joystick = screen.getByTestId("mobile-joystick");
    mockJoystickLayout(joystick);

    fireEvent.pointerDown(joystick, {
      clientX: 100,
      clientY: 100,
      pointerId: 7,
      pointerType: "touch",
    });
    fireEvent.pointerMove(joystick, {
      clientX: 100,
      clientY: 40,
      pointerId: 7,
      pointerType: "touch",
    });

    const heldVector = mobileControls.setMovementVector.mock.calls.at(-1)?.[0];
    expect(Math.abs(heldVector.z)).toBeGreaterThan(0.1);

    rerender(<MobileControlDock {...props} disabled />);
    expect(mobileControls.setMovementVector).toHaveBeenLastCalledWith({ x: 0, z: 0 });

    rerender(<MobileControlDock {...props} disabled={false} />);
    expect(mobileControls.setMovementVector).toHaveBeenLastCalledWith(heldVector);

    fireEvent.pointerUp(window, {
      clientX: 100,
      clientY: 40,
      pointerId: 7,
      pointerType: "touch",
    });
    expect(mobileControls.setMovementVector).toHaveBeenLastCalledWith({ x: 0, z: 0 });
  });
});
