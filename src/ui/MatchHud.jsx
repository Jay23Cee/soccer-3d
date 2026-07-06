import DesktopMatchHud from "./DesktopMatchHud";
import HalftimeOverlay from "./HalftimeOverlay";
import MobileMatchHud from "./MobileMatchHud";
import { BroadcastScoreboard, MatchEventBanner } from "./MatchHudChrome";

export default function MatchHud({
  halftimeState,
  matchEvent,
  matchStarted,
  overlayPulseType,
  runtimePolicy,
  showFullTimePresentation,
  skipHalftime,
  teamOne,
  teamOneScore,
  teamTwo,
  teamTwoScore,
  timeLeft,
  mobileControls,
  mobileControlSettings,
  mobileTutorialOpen,
  onDismissMobileTutorial,
  onOpenMobileTutorial,
  ...hudProps
}) {
  const useCompactMobileHud = runtimePolicy?.hudMode === "compactMobile";
  const halftimeSkipLabel = useCompactMobileHud ? "Skip Halftime" : "Skip Halftime (Space)";

  return (
    <>
      {matchStarted && !useCompactMobileHud && (
        <>
          <BroadcastScoreboard
            teamOne={teamOne}
            teamTwo={teamTwo}
            teamOneScore={teamOneScore}
            teamTwoScore={teamTwoScore}
            timeLeft={timeLeft}
            gameState={hudProps.gameState}
            matchEvent={matchEvent}
            pulseType={overlayPulseType}
            presentationMode={showFullTimePresentation ? "backup" : "primary"}
          />
          <MatchEventBanner event={matchEvent} />
        </>
      )}

      {matchStarted &&
        (useCompactMobileHud ? (
          <MobileMatchHud
            landscapeRecommendationLabel={hudProps.landscapeRecommendationLabel}
            mobileControls={mobileControls}
            mobileControlSettings={mobileControlSettings}
            mobileTutorialOpen={mobileTutorialOpen}
            onDismissMobileTutorial={onDismissMobileTutorial}
            onOpenMobileTutorial={onOpenMobileTutorial}
            runtimePolicy={runtimePolicy}
            teamOne={teamOne}
            teamOneScore={teamOneScore}
            teamTwo={teamTwo}
            teamTwoScore={teamTwoScore}
            timeLeft={timeLeft}
            matchEvent={matchEvent}
            {...hudProps}
          />
        ) : (
          <DesktopMatchHud
            overlayPulseType={overlayPulseType}
            teamOne={teamOne}
            teamTwo={teamTwo}
            {...hudProps}
          />
        ))}

      {halftimeState.active && (
        <HalftimeOverlay
          teamOne={teamOne}
          teamTwo={teamTwo}
          teamOneScore={teamOneScore}
          teamTwoScore={teamTwoScore}
          matchStats={hudProps.matchStats}
          canSkip={halftimeState.canSkip}
          onSkip={skipHalftime}
          skipLabel={halftimeSkipLabel}
        />
      )}
    </>
  );
}
