import LandingHero from "./LandingHero";
import LandingSetupPanel from "./LandingSetupPanel";
import LandingTitleScreen from "./LandingTitleScreen";

export default function LandingFlow({
  allowBallControl = true,
  appTitle,
  cameraOptions,
  cameraPovMode,
  cameraSelectionLocked,
  controlFocusDescription,
  controlTarget,
  controlTargets,
  difficulty,
  difficultyOptions,
  isMobileLayout = false,
  landingScreen,
  onBackToTitle,
  onOpenMenu,
  onSelectCamera,
  onSelectControlTarget,
  onSelectDifficulty,
  onStartMatch,
  optionsPanel,
  selectedCameraLabel,
  selectedDifficultyDetail,
  setupSummaryItems,
  showLandscapeRecommendation,
  statusLabel,
  teamOneName,
  teamTwoName,
}) {
  return (
    <LandingHero appTitle={appTitle} mode={landingScreen}>
      {landingScreen === "title" ? (
        <LandingTitleScreen
          appTitle={appTitle}
          statusLabel={statusLabel}
          teamOneName={teamOneName}
          teamTwoName={teamTwoName}
          onStartMatch={onStartMatch}
          onOpenMenu={onOpenMenu}
        />
      ) : (
        <LandingSetupPanel
          appTitle={appTitle}
          statusLabel={statusLabel}
          teamOneName={teamOneName}
          teamTwoName={teamTwoName}
          setupSummaryItems={setupSummaryItems}
          difficultyOptions={difficultyOptions}
          selectedDifficultyValue={difficulty}
          selectedDifficultyDetail={selectedDifficultyDetail}
          cameraOptions={cameraOptions}
          selectedCameraValue={cameraPovMode}
          selectedCameraLabel={selectedCameraLabel}
          cameraSelectionLocked={cameraSelectionLocked}
          controlTarget={controlTarget}
          controlTargets={controlTargets}
          controlFocusDescription={controlFocusDescription}
          allowBallControl={allowBallControl}
          isMobileLayout={isMobileLayout}
          onStartMatch={onStartMatch}
          onBackToTitle={onBackToTitle}
          onSelectDifficulty={onSelectDifficulty}
          onSelectCamera={onSelectCamera}
          onSelectControlTarget={onSelectControlTarget}
          optionsPanel={optionsPanel}
          showLandscapeRecommendation={showLandscapeRecommendation}
        />
      )}
    </LandingHero>
  );
}
