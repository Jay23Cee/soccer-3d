import AppShell from "../ui/AppShell";
import EndMatchFlow from "../ui/EndMatchFlow";
import LandingFlow from "../ui/LandingFlow";
import MatchHud from "../ui/MatchHud";
import MatchScene from "../ui/MatchScene";
import useAppCoordinator from "./useAppCoordinator";

export default function AppRoot() {
  const {
    endMatch,
    hud,
    landing,
    scene,
    shellProps,
    showFullTimePresentation,
    showLanding,
  } = useAppCoordinator();

  return (
    <AppShell {...shellProps}>
      {showLanding ? <LandingFlow {...landing} /> : null}
      <MatchHud {...hud} />
      {showFullTimePresentation ? <EndMatchFlow {...endMatch} /> : null}
      <MatchScene {...scene} />
    </AppShell>
  );
}
