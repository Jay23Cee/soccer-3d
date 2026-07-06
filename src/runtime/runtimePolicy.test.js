import { describe, expect, it } from "vitest";
import {
  INPUT_MODE_OVERRIDES,
  RUNTIME_CAMERA_POLICIES,
  RUNTIME_CONTROL_POLICIES,
  RUNTIME_FORM_FACTORS,
  RUNTIME_HUD_MODES,
  RUNTIME_INPUT_SOURCES,
  RUNTIME_INTERACTION_MODES,
  RUNTIME_ORIENTATIONS,
  detectRuntimePolicy,
  resolveRuntimePolicy,
} from "./runtimePolicy";

describe("runtimePolicy", () => {
  it("resolves a touch phone to compact mobile mode", () => {
    const policy = resolveRuntimePolicy({
      viewportWidth: 390,
      viewportHeight: 844,
      hasTouch: true,
      coarsePointer: true,
    });

    expect(policy.interactionMode).toBe(RUNTIME_INTERACTION_MODES.MOBILE);
    expect(policy.formFactor).toBe(RUNTIME_FORM_FACTORS.PHONE);
    expect(policy.orientation).toBe(RUNTIME_ORIENTATIONS.PORTRAIT);
    expect(policy.inputSource).toBe(RUNTIME_INPUT_SOURCES.TOUCH);
    expect(policy.hudMode).toBe(RUNTIME_HUD_MODES.COMPACT_MOBILE);
    expect(policy.controlPolicy).toBe(RUNTIME_CONTROL_POLICIES.PLAYER_ONLY);
    expect(policy.cameraPolicy).toBe(RUNTIME_CAMERA_POLICIES.MOBILE_RESTRICTED);
    expect(policy.mobileControlsEnabled).toBe(true);
    expect(policy.viewportHeight).toBe(844);
  });

  it("resolves a landscape phone to compact mobile mode", () => {
    const policy = resolveRuntimePolicy({
      viewportWidth: 915,
      viewportHeight: 412,
      hasTouch: true,
      coarsePointer: true,
    });

    expect(policy.interactionMode).toBe(RUNTIME_INTERACTION_MODES.MOBILE);
    expect(policy.formFactor).toBe(RUNTIME_FORM_FACTORS.PHONE);
    expect(policy.orientation).toBe(RUNTIME_ORIENTATIONS.LANDSCAPE);
  });

  it("resolves a landscape touch tablet to mobile interaction mode", () => {
    const policy = resolveRuntimePolicy({
      viewportWidth: 1024,
      viewportHeight: 768,
      hasTouch: true,
      coarsePointer: true,
    });

    expect(policy.interactionMode).toBe(RUNTIME_INTERACTION_MODES.MOBILE);
    expect(policy.formFactor).toBe(RUNTIME_FORM_FACTORS.TABLET);
    expect(policy.orientation).toBe(RUNTIME_ORIENTATIONS.LANDSCAPE);
  });

  it("keeps a wide desktop in desktop mode", () => {
    const policy = resolveRuntimePolicy({
      viewportWidth: 1400,
      viewportHeight: 900,
      hasTouch: false,
      coarsePointer: false,
    });

    expect(policy.interactionMode).toBe(RUNTIME_INTERACTION_MODES.DESKTOP);
    expect(policy.formFactor).toBe(RUNTIME_FORM_FACTORS.DESKTOP);
    expect(policy.orientation).toBe(RUNTIME_ORIENTATIONS.LANDSCAPE);
    expect(policy.inputSource).toBe(RUNTIME_INPUT_SOURCES.KEYBOARD);
    expect(policy.mobileControlsEnabled).toBe(false);
  });

  it("honors the manual mobile override", () => {
    const policy = resolveRuntimePolicy({
      inputModeOverride: INPUT_MODE_OVERRIDES.MOBILE,
      viewportWidth: 1440,
      viewportHeight: 900,
      hasTouch: false,
      coarsePointer: false,
    });

    expect(policy.interactionMode).toBe(RUNTIME_INTERACTION_MODES.MOBILE);
    expect(policy.formFactor).toBe(RUNTIME_FORM_FACTORS.TABLET);
    expect(policy.orientation).toBe(RUNTIME_ORIENTATIONS.LANDSCAPE);
  });

  it("honors the manual desktop override", () => {
    const policy = resolveRuntimePolicy({
      inputModeOverride: INPUT_MODE_OVERRIDES.DESKTOP,
      viewportWidth: 390,
      viewportHeight: 844,
      hasTouch: true,
      coarsePointer: true,
    });

    expect(policy.interactionMode).toBe(RUNTIME_INTERACTION_MODES.DESKTOP);
    expect(policy.formFactor).toBe(RUNTIME_FORM_FACTORS.DESKTOP);
    expect(policy.orientation).toBe(RUNTIME_ORIENTATIONS.PORTRAIT);
  });

  it("detects matchMedia-driven pointers and touch from the browser objects", () => {
    const policy = detectRuntimePolicy({
      windowObject: {
        innerWidth: 430,
        innerHeight: 932,
        matchMedia: (query) => ({
          matches: query === "(pointer: coarse)" || query === "(any-pointer: coarse)",
        }),
      },
      navigatorObject: {
        maxTouchPoints: 5,
      },
    });

    expect(policy.interactionMode).toBe(RUNTIME_INTERACTION_MODES.MOBILE);
    expect(policy.formFactor).toBe(RUNTIME_FORM_FACTORS.PHONE);
    expect(policy.orientation).toBe(RUNTIME_ORIENTATIONS.PORTRAIT);
  });
});
