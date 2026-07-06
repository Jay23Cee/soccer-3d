import React, { useCallback, useEffect, useRef } from "react";
import { clockLabel, formatClock } from "../app/appHelpers";
import { GAME_STATES, TEAM_IDS } from "../config/gameConfig";
import { formatMatchEventLabel } from "../match/events";
import { MatchEventBanner } from "./MatchHudChrome";
import MatchStoryPanel from "./MatchStoryPanel";
import MobileControlDock from "./MobileControlDock";
import MobileDebugOverlay from "./MobileDebugOverlay";

function TutorialCard({ onClose }) {
  return (
    <div className="mobile-tutorial-backdrop" data-testid="mobile-tutorial">
      <section className="mobile-tutorial-card" aria-modal="true" role="dialog">
        <p className="mobile-tutorial-kicker">Mobile Controls</p>
        <h2>Two thumbs, full-screen pause menu.</h2>
        <ul className="mobile-tutorial-list">
          <li>Drag the left pad to move.</li>
          <li>Hold then release Shoot to strike.</li>
          <li>Tap Pass when you have the ball.</li>
          <li>Tap Switch and Tackle while defending.</li>
          <li>Open the pause menu for camera, restart, and help.</li>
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
  landscapeRecommendationLabel = "Best played in landscape.",
  matchEvent,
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
  showLandscapeRecommendation,
  shotMeterPercent,
  shotMeterState,
  showShotMeter,
  skipIntro,
  sprintStatusLabel,
  statusLabel,
  teamOne,
  teamOneScore,
  teamTwo,
  teamTwoScore,
  timeLeft,
  togglePause,
}) {
  const { clearAllInputs } = mobileControls;
  const menuManagedPauseRef = useRef(false);
  const isLandscape = runtimePolicy?.orientation === "landscape";
  const liveChipLabel = possessionState ? possessionOwnerLabel : "Loose Ball";
  const comboLabel = comboStreak > 0 ? `Combo x${comboMultiplier.toFixed(2)}` : "Combo idle";
  const boostLabel = activeBoost
    ? `${activeBoost.label} ${Math.max(1, Math.ceil(boostTimeLeftMs / 1000))}s`
    : "Boost none";
  const formattedTime = formatClock(timeLeft);
  const modeLabel = clockLabel(gameState).toUpperCase();
  const replayTitle = replayState.isPlaying
    ? replayState.source === "highlights" && replayState.playlistLength > 0
      ? `Highlights ${replayState.playlistIndex + 1}/${replayState.playlistLength}`
      : replayState.eventType === "goal"
        ? "Goal Replay"
        : "Replay"
    : null;
  const liveStatusLabel =
    !replayState.isPlaying && gameState !== GAME_STATES.IN_PLAY ? clockLabel(gameState) : null;
  const eventCallout = formatMatchEventLabel(matchEvent);
  const menuCloseLabel =
    menuManagedPauseRef.current &&
    gameState === GAME_STATES.PAUSED &&
    !replayState.isPlaying
      ? "Resume Match"
      : "Close";
  const showResumeAction =
    gameState === GAME_STATES.PAUSED &&
    !replayState.isPlaying &&
    !menuManagedPauseRef.current;
  const activePlayerHasPossession =
    possessionState?.teamId === TEAM_IDS.TEAM_ONE && possessionState?.playerId === activeProfile.playerId;
  const showLiveContext = gameState === GAME_STATES.IN_PLAY && !optionsExpanded && !replayState.isPlaying;
  const showLiveShotMeter = showLiveContext && showShotMeter && shotMeterState.isCharging;
  const showLiveStaminaMeter =
    showLiveContext && (sprintStatusLabel !== "OFF" || activeStaminaPercent < 100);
  const actionStateLabel = activePlayerHasPossession
    ? "Shoot / Pass ready"
    : possessionState?.teamId === TEAM_IDS.TEAM_ONE
      ? "Support the ball"
      : possessionState?.teamId === TEAM_IDS.TEAM_TWO
        ? "Defend / Tackle"
        : "Loose ball";
  const dockDisabled = optionsExpanded || replayState.isPlaying || !playerControlsEnabled;

  useEffect(() => {
    if (!optionsExpanded) {
      return;
    }

    clearAllInputs();
  }, [clearAllInputs, optionsExpanded]);

  const handleToggleMenu = useCallback(() => {
    clearAllInputs();

    if (optionsExpanded) {
      const resumeManagedPause =
        menuManagedPauseRef.current &&
        gameState === GAME_STATES.PAUSED &&
        !replayState.isPlaying;

      menuManagedPauseRef.current = false;
      onToggleOptions();

      if (resumeManagedPause) {
        togglePause();
      }
      return;
    }

    const openingFromLivePlay = gameState === GAME_STATES.IN_PLAY && !replayState.isPlaying;
    menuManagedPauseRef.current = openingFromLivePlay;

    if (openingFromLivePlay) {
      togglePause();
    }

    onToggleOptions();
  }, [
    clearAllInputs,
    gameState,
    onToggleOptions,
    optionsExpanded,
    replayState.isPlaying,
    togglePause,
  ]);

  const handleResumeFromMenu = useCallback(() => {
    menuManagedPauseRef.current = false;
    onToggleOptions();

    if (gameState === GAME_STATES.PAUSED && !replayState.isPlaying) {
      togglePause();
    }
  }, [gameState, onToggleOptions, replayState.isPlaying, togglePause]);

  return (
    <>
      <div
        className={`mobile-hud-shell${isLandscape ? " is-landscape" : ""}`}
        data-testid="mobile-hud"
      >
        <div className="mobile-test-anchors" aria-hidden="true">
          <span className="status-label">{statusLabel}</span>
          <span data-testid="score-team-one">{teamOneScore}</span>
          <span data-testid="score-team-two">{teamTwoScore}</span>
          <span data-testid="match-clock">{formattedTime}</span>
          <MatchEventBanner event={matchEvent} />
          {!optionsExpanded && (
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
          )}
        </div>

        <div className="mobile-minimal-header">
          {showLandscapeRecommendation && (
            <p
              className="orientation-recommendation orientation-recommendation-mobile-compact"
              data-testid="orientation-recommendation"
            >
              {landscapeRecommendationLabel}
            </p>
          )}

          <button
            className={optionsExpanded ? "btn-primary mobile-sheet-toggle" : "btn-ghost mobile-sheet-toggle"}
            data-testid="mobile-menu-button"
            onClick={handleToggleMenu}
            type="button"
            aria-expanded={optionsExpanded}
          >
            Menu
          </button>
        </div>

        <div
          className={`mobile-live-score${replayState.isPlaying ? " is-replay" : ""}`}
          data-testid="mobile-live-score"
          data-layout={replayState.isPlaying ? "replay-card" : "live-score"}
        >
          {replayState.isPlaying ? (
            <p className="mobile-live-kicker" data-testid="mobile-replay-title">
              {replayTitle}
            </p>
          ) : null}
          <p className="mobile-live-scoreline">
            {teamOne.shortName} {teamOneScore} - {teamTwoScore} {teamTwo.shortName}
          </p>
          <p className="mobile-live-scoremeta">
            <span>{formattedTime}</span>
            {replayState.isPlaying ? (
              <span className="mobile-live-badge">Replay</span>
            ) : liveStatusLabel ? (
              <span className="mobile-live-badge">{liveStatusLabel}</span>
            ) : null}
          </p>
        </div>

        {showLiveContext && (
          <div className={`mobile-live-context${isLandscape ? " is-landscape" : ""}`}>
            <div className="mobile-live-context-chips">
              <span
                className={`mobile-context-chip${
                  activePlayerHasPossession
                    ? " is-active"
                    : possessionState?.teamId === TEAM_IDS.TEAM_TWO
                      ? " is-warning"
                      : ""
                }`}
                data-testid="mobile-action-state-chip"
              >
                {actionStateLabel}
              </span>
            </div>

            {showLiveShotMeter && (
              <section
                className={`mobile-live-meter-card is-shot${
                  shotMeterState.isCharging ? " is-charging" : ""
                }`}
                data-testid="mobile-live-shot-meter"
              >
                <div className="mobile-meter-row">
                  <span>Shot Power</span>
                  <strong>{shotMeterPercent}%</strong>
                </div>
                <div className="mobile-meter-track" aria-hidden="true">
                  <span className="mobile-meter-fill" style={{ width: `${shotMeterPercent}%` }} />
                </div>
              </section>
            )}

            {showLiveStaminaMeter && (
              <section className="mobile-live-meter-card is-stamina" data-testid="mobile-live-stamina-meter">
                <div className="mobile-meter-row">
                  <span>Stamina</span>
                  <strong>{activeStaminaPercent}%</strong>
                </div>
                <div className="mobile-meter-row is-secondary">
                  <span>{liveChipLabel}</span>
                  <span>Sprint {sprintStatusLabel}</span>
                </div>
                <div className="mobile-meter-track" aria-hidden="true">
                  <span className="mobile-meter-fill" style={{ width: `${activeStaminaPercent}%` }} />
                </div>
              </section>
            )}
          </div>
        )}

        {replayState.canSkip && (
          <button
            className="btn-primary mobile-floating-button is-replay"
            data-testid="skip-replay-button"
            onClick={handleSkipReplay}
            type="button"
          >
            Skip Replay
          </button>
        )}

        {gameState === GAME_STATES.INTRO && (
          <button className="btn-ghost mobile-floating-button is-intro" onClick={skipIntro} type="button">
            Skip Intro
          </button>
        )}

        <MobileControlDock
          activeProfile={activeProfile}
          controlsEnabled={playerControlsEnabled}
          disabled={dockDisabled}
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
            className="mobile-menu-overlay-backdrop"
            onClick={handleToggleMenu}
            type="button"
          />
          <section
            className="mobile-menu-overlay"
            data-testid="mobile-menu-overlay"
            aria-modal="true"
            role="dialog"
          >
            <div className="mobile-menu-overlay-header">
              <div className="mobile-menu-scorecard">
                <p className="mobile-sheet-kicker">
                  {gameState === GAME_STATES.PAUSED ? "Match Paused" : "Match Menu"}
                </p>
                <h2 data-testid="mobile-menu-scorecard">
                  {teamOne.shortName} {teamOneScore} - {teamTwoScore} {teamTwo.shortName}
                </h2>
                <p className="mobile-menu-status">
                  <span>{formattedTime}</span>
                  <span>{modeLabel}</span>
                  <span>{statusLabel}</span>
                </p>
              </div>

              <button
                className={menuCloseLabel === "Resume Match" ? "btn-primary" : "btn-ghost"}
                onClick={handleToggleMenu}
                type="button"
              >
                {menuCloseLabel}
              </button>
            </div>

            <div className="mobile-menu-summary-grid">
              <section className="mobile-menu-summary-card" data-testid="active-player-label">
                <div className="mobile-menu-summary-row">
                  <span>{activeProfile.label}</span>
                  <strong>{activePlayerStrength}</strong>
                </div>
                <div className="mobile-menu-summary-row is-secondary">
                  <span>{activeMovementSpeed.toFixed(1)} SPD</span>
                  <span data-testid="hud-cpu-phase">{cpuPhaseLabel}</span>
                </div>
              </section>

              {showShotMeter && (
                <section
                  className={`mobile-menu-summary-card${
                    shotMeterState.isCharging ? " is-charging" : ""
                  }`}
                  data-testid="shot-meter"
                >
                  <div className="mobile-meter-row">
                    <span>Shot</span>
                    <strong data-testid="shot-meter-value">{shotMeterPercent}%</strong>
                  </div>
                  <div className="mobile-meter-track" aria-hidden="true">
                    <span className="mobile-meter-fill" style={{ width: `${shotMeterPercent}%` }} />
                  </div>
                </section>
              )}

              <section className="mobile-menu-summary-card" data-testid="stamina-meter">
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
              </section>

              <section className="mobile-menu-summary-card">
                <div className="mobile-menu-chip-grid">
                  <span className="mobile-chip">{liveChipLabel}</span>
                  <span className={`mobile-chip${comboWarning ? " is-warning" : ""}`}>{comboLabel}</span>
                  <span className={`mobile-chip${activeBoost ? " is-active" : ""}`}>{boostLabel}</span>
                  <span className="mobile-chip">Difficulty {difficulty}</span>
                </div>
                <p className="mobile-menu-event">{eventCallout || `${appTitle} ready`}</p>
              </section>
            </div>

            {optionsPanel}

            <p className="help-text">{helpText}</p>

            <div className="mobile-menu-actions">
              {showResumeAction && (
                <button className="btn-primary" onClick={handleResumeFromMenu} type="button">
                  Resume Match
                </button>
              )}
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
