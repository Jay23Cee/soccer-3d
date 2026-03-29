import React, { useEffect } from "react";
import { GAME_STATES } from "../config/gameConfig";
import MatchStoryPanel from "./MatchStoryPanel";
import MobileControlDock from "./MobileControlDock";
import MobileDebugOverlay from "./MobileDebugOverlay";

function TutorialCard({ onClose }) {
  return (
    <div className="mobile-tutorial-backdrop" data-testid="mobile-tutorial">
      <section className="mobile-tutorial-card" aria-modal="true" role="dialog">
        <p className="mobile-tutorial-kicker">Mobile Controls</p>
        <h2>Two thumbs, no full-screen menu.</h2>
        <ul className="mobile-tutorial-list">
          <li>Drag the left pad to move.</li>
          <li>Hold then release Shoot to strike.</li>
          <li>Tap Pass when you have the ball.</li>
          <li>Tap Switch and Tackle while defending.</li>
          <li>Open the sheet for camera, restart, and help.</li>
        </ul>
        <button className="btn-primary" onClick={onClose} type="button">
          Start Playing
        </button>
      </section>
    </div>
  );
}

export default function MobileMatchHud({
  activeBoost,
  activeMovementSpeed,
  activePlayerStrength,
  activeProfile,
  activeStaminaPercent,
  appTitle,
  boostTimeLeftMs,
  comboMultiplier,
  comboStreak,
  comboWarning,
  cpuPhaseLabel,
  difficulty,
  eventTimeline,
  gameState,
  handleSkipReplay,
  helpText,
  matchStats,
  mobileControlSettings,
  mobileControls,
  mobileTutorialOpen,
  onDismissMobileTutorial,
  onOpenMobileTutorial,
  onResetBall,
  onToggleOptions,
  optionsExpanded,
  optionsPanel,
  playerControlsEnabled,
  possessionOwnerLabel,
  possessionState,
  primaryOpponentAiState,
  replayState,
  returnToLandingHub,
  runtimePolicy,
  shotMeterPercent,
  shotMeterState,
  showShotMeter,
  skipIntro,
  sprintStatusLabel,
  statusLabel,
  teamOne,
  teamTwo,
  togglePause,
}) {
  const { clearAllInputs } = mobileControls;
  const liveChipLabel = possessionState ? possessionOwnerLabel : "Loose Ball";
  const comboLabel = comboStreak > 0 ? `Combo x${comboMultiplier.toFixed(2)}` : "Combo idle";
  const boostLabel = activeBoost
    ? `${activeBoost.label} ${Math.max(1, Math.ceil(boostTimeLeftMs / 1000))}s`
    : "Boost none";

  useEffect(() => {
    if (!optionsExpanded) {
      return;
    }

    clearAllInputs();
  }, [clearAllInputs, optionsExpanded]);

  return (
    <>
      <div className="mobile-hud-shell" data-testid="mobile-hud">
        <div className="mobile-top-bar">
          <div className="mobile-top-copy">
            <strong>{appTitle}</strong>
            <span>{statusLabel}</span>
          </div>

          <div className="mobile-top-actions">
            <button
              className={optionsExpanded ? "btn-primary mobile-sheet-toggle" : "btn-ghost mobile-sheet-toggle"}
              onClick={onToggleOptions}
              type="button"
              aria-expanded={optionsExpanded}
            >
              Menu
            </button>
            {(gameState === GAME_STATES.IN_PLAY || gameState === GAME_STATES.PAUSED) && (
              <button
                className={gameState === GAME_STATES.PAUSED ? "btn-primary" : "btn-warning"}
                disabled={replayState.isPlaying}
                onClick={togglePause}
                type="button"
              >
                {gameState === GAME_STATES.PAUSED ? "Resume" : "Pause"}
              </button>
            )}
          </div>
        </div>

        <div className="mobile-fixture-strip">
          <span>{teamOne.shortName}</span>
          <span className="fixture-vs">vs</span>
          <span>{teamTwo.shortName}</span>
        </div>

        <div className="mobile-live-chips">
          <span className="mobile-chip">{liveChipLabel}</span>
          <span className={`mobile-chip${comboWarning ? " is-warning" : ""}`}>{comboLabel}</span>
          <span className={`mobile-chip${activeBoost ? " is-active" : ""}`}>{boostLabel}</span>
        </div>

        <div className="mobile-player-strip" data-testid="active-player-label">
          <span>{activeProfile.label}</span>
          <span>{activePlayerStrength}</span>
          <span>{activeMovementSpeed.toFixed(1)} SPD</span>
          <span data-testid="hud-cpu-phase">{cpuPhaseLabel}</span>
        </div>

        {showShotMeter && (
          <div
            className={`mobile-meter-card${shotMeterState.isCharging ? " is-charging" : ""}`}
            data-testid="shot-meter"
          >
            <div className="mobile-meter-row">
              <span>Shot</span>
              <strong data-testid="shot-meter-value">{shotMeterPercent}%</strong>
            </div>
            <div className="mobile-meter-track" aria-hidden="true">
              <span className="mobile-meter-fill" style={{ width: `${shotMeterPercent}%` }} />
            </div>
          </div>
        )}

        <div className="mobile-meter-card" data-testid="stamina-meter">
          <div className="mobile-meter-row">
            <span>Stamina</span>
            <strong data-testid="stamina-value">{activeStaminaPercent}%</strong>
          </div>
          <div className="mobile-meter-row is-secondary">
            <span data-testid="hud-possession-owner">{liveChipLabel}</span>
            <span data-testid="sprint-state">Sprint: {sprintStatusLabel}</span>
          </div>
          <div className="mobile-meter-track" aria-hidden="true">
            <span className="mobile-meter-fill" style={{ width: `${activeStaminaPercent}%` }} />
          </div>
        </div>

        {replayState.canSkip && (
          <button
            className="btn-primary mobile-floating-button"
            data-testid="skip-replay-button"
            onClick={handleSkipReplay}
            type="button"
          >
            Skip Replay
          </button>
        )}

        {gameState === GAME_STATES.INTRO && (
          <button className="btn-ghost mobile-floating-button" onClick={skipIntro} type="button">
            Skip Intro
          </button>
        )}

        <MobileControlDock
          activeProfile={activeProfile}
          controlsEnabled={playerControlsEnabled}
          disabled={optionsExpanded || replayState.isPlaying || gameState === GAME_STATES.PAUSED}
          mobileControls={mobileControls}
          mobileControlSettings={mobileControlSettings}
          possessionState={possessionState}
          replayState={replayState}
          shotMeterState={shotMeterState}
        />

        {import.meta.env.DEV && mobileControlSettings.showDebugOverlay && (
          <MobileDebugOverlay
            activeProfile={activeProfile}
            controlMode="player"
            mobileInputState={mobileControls.mobileInputState}
            possessionState={possessionState}
            runtimePolicy={runtimePolicy}
            shotMeterState={shotMeterState}
          />
        )}
      </div>

      {optionsExpanded && (
        <>
          <button
            aria-label="Close menu"
            className="mobile-sheet-backdrop"
            onClick={onToggleOptions}
            type="button"
          />
          <section className="mobile-bottom-sheet" data-testid="mobile-bottom-sheet">
            <div className="mobile-bottom-sheet-header">
              <div>
                <p className="mobile-sheet-kicker">Compact Match Shell</p>
                <h2>Options</h2>
              </div>
              <button className="btn-ghost" onClick={onToggleOptions} type="button">
                Close
              </button>
            </div>

            {optionsPanel}

            <p className="help-text">{helpText}</p>

            <div className="mobile-sheet-actions">
              <button className="btn-ghost" onClick={onOpenMobileTutorial} type="button">
                Controls Guide
              </button>
              <button className="btn-ghost" onClick={onResetBall} type="button">
                Reset Ball
              </button>
              <button className="btn-danger" onClick={returnToLandingHub} type="button">
                Restart Match
              </button>
            </div>

            <MatchStoryPanel
              matchStats={matchStats}
              eventTimeline={eventTimeline}
              replayState={replayState}
              aiState={primaryOpponentAiState}
              difficulty={difficulty}
              possessionOwnerLabel={possessionOwnerLabel}
              cpuPhaseLabel={cpuPhaseLabel}
              teamOneShortName={teamOne.shortName}
              teamTwoShortName={teamTwo.shortName}
            />
          </section>
        </>
      )}

      {mobileTutorialOpen && <TutorialCard onClose={onDismissMobileTutorial} />}
    </>
  );
}
