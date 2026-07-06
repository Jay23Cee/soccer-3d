import { useCallback, useEffect, useState } from "react";

const MOBILE_TUTORIAL_STORAGE_KEY = "soccer-3d-mobile-controls-tutorial-dismissed";

function readStoredMobileTutorialDismissed() {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.localStorage.getItem(MOBILE_TUTORIAL_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export default function useMobileTutorial({ isMobileInteractionMode, matchStarted }) {
  const [mobileTutorialDismissed, setMobileTutorialDismissed] = useState(() =>
    readStoredMobileTutorialDismissed()
  );
  const [mobileTutorialOpen, setMobileTutorialOpen] = useState(false);

  useEffect(() => {
    if (!isMobileInteractionMode || !matchStarted || mobileTutorialDismissed) {
      return;
    }

    setMobileTutorialOpen(true);
  }, [isMobileInteractionMode, matchStarted, mobileTutorialDismissed]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.localStorage.setItem(
        MOBILE_TUTORIAL_STORAGE_KEY,
        mobileTutorialDismissed ? "true" : "false"
      );
    } catch {
      // Ignore storage failures in private or test contexts.
    }
  }, [mobileTutorialDismissed]);

  const dismissMobileTutorial = useCallback(() => {
    setMobileTutorialDismissed(true);
    setMobileTutorialOpen(false);
  }, []);

  const openMobileTutorial = useCallback(() => {
    setMobileTutorialOpen(true);
  }, []);

  return {
    dismissMobileTutorial,
    mobileTutorialDismissed,
    mobileTutorialOpen,
    openMobileTutorial,
  };
}
