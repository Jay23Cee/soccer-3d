import { GAME_STATES } from "../config/gameConfig";
import MatchStoryPanel from "./MatchStoryPanel";

export default function DesktopMatchHud({
  activeBoost,
  activeMovementSpeed,
  activePlayerStrength,
  activeProfile,
  activeStaminaPercent,
  appTitle,
  appliedComboMultiplier,
  boostTimeLeftMs,
  comboMultiplier,
  comboStreak,
  comboTimeLeftMs,
  comboWarning,
  controlTarget,
  controlTargets,
  cpuPhaseLabel,
  difficulty,
  eventTimeline,
  gameState,
  handleSkipReplay,
  helpText,
  matchStats,
  onResetBall,
  onSelectBallControl,
  onSelectPlayerControl,
  onToggleOptions,
  optionsExpanded,
  optionsPanel,
  overlayPulseType,
  perfectWindowStartPercent,
  perfectWindowWidthPercent,
  playerControlsEnabled,
  possessionOwnerLabel,
  possessionState,
  primaryOpponentAiState,
  replayState,
  returnToLandingHub,
  shotMeterPercent,
  shotMeterState,
  showShotMeter,
  skipIntro,
  sprintStatusLabel,
  staminaToneClass,
  statusLabel,
  teamOne,
  teamTwo,
  togglePause,
}) {
  return (
    <div className={`overlay is-live${overlayPulseType ? ` pulse-${overlayPulseType}` : ""}`}>
      <div className="overlay-header">
        <h1>{appTitle}</h1>
        <p className="status-label">{statusLabel}</p>
      </div>

      <p className="fixture-label">
        <span>{teamOne.name}</span>
        <span className="fixture-vs">vs</span>
        <span>{teamTwo.name}</span>
      </p>

      <div className="controls controls-compact">
        <button
          className={controlTarget === controlTargets.PLAYER ? "btn-primary" : "btn-ghost"}
          onClick={onSelectPlayerControl}
          type="button"
          aria-pressed={controlTarget === controlTargets.PLAYER}
        >
          Control Player
        </button>

        <button
          className={controlTarget === controlTargets.BALL ? "btn-primary" : "btn-ghost"}
          onClick={onSelectBallControl}
          type="button"
          aria-pressed={controlTarget === controlTargets.BALL}
        >
          Control Ball
        </button>

        <button
          className={optionsExpanded ? "btn-primary" : "btn-ghost"}
          onClick={onToggleOptions}
          type="button"
          aria-expanded={optionsExpanded}
        >
          Options
        </button>

        {replayState.canSkip && (
          <button
            className="btn-primary"
            data-testid="skip-replay-button"
            onClick={handleSkipReplay}
            type="button"
          >
            Skip Replay (R)
          </button>
        )}

        {gameState === GAME_STATES.INTRO && (
          <button className="btn-ghost" onClick={skipIntro} type="button">
            Skip Intro
          </button>
        )}

        {(gameState === GAME_STATES.IN_PLAY || gameState === GAME_STATES.PAUSED) && (
          <button
            className={gameState === GAME_STATES.PAUSED ? "btn-primary" : "btn-warning"}
            onClick={togglePause}
            type="button"
            disabled={replayState.isPlaying}
          >
            {gameState === GAME_STATES.PAUSED ? "Resume" : "Pause"}
          </button>
        )}

        <button className="btn-ghost" onClick={onResetBall} type="button">
          Reset Ball
        </button>

        <button className="btn-danger" onClick={returnToLandingHub} type="button">
          Restart Match
        </button>
      </div>

      <p className="active-player-chip" data-testid="active-player-label">
        <span>Active Player:</span>
        <strong>{activeProfile.label}</strong>
        <span>{activePlayerStrength}</span>
        <span className="active-player-speed">{activeMovementSpeed.toFixed(1)} SPD</span>
      </p>

      <p className="boost-label" data-testid="hud-possession-owner">
        Possession: {possessionState ? possessionOwnerLabel : "Loose Ball"}
      </p>

      <p className="combo-label" data-testid="hud-cpu-phase">
        CPU Phase: {cpuPhaseLabel}
      </p>

      <p className={`boost-label ${activeBoost ? "is-active" : ""}`}>
        Boost:{" "}
        {activeBoost
          ? `${activeBoost.label} ${Math.max(1, Math.ceil(boostTimeLeftMs / 1000))}s x${appliedComboMultiplier.toFixed(2)}`
          : "None"}
      </p>

      <p
        className={`combo-label ${comboStreak > 0 ? "is-active" : ""}${
          comboWarning ? " is-warning" : ""
        }`}
        data-testid="combo-status"
      >
        Combo:{" "}
        {comboStreak > 0
          ? `x${comboMultiplier.toFixed(2)} | Streak ${comboStreak} | ${Math.max(
              0.1,
              comboTimeLeftMs / 1000
            ).toFixed(1)}s`
          : "None"}
      </p>

      {showShotMeter && (
        <div
          className={`shot-meter${playerControlsEnabled ? " is-active" : ""}${
            shotMeterState.isCharging ? " is-charging" : ""
          }${shotMeterState.isPerfect ? " is-perfect" : ""}`}
          data-testid="shot-meter"
        >
          <span className="shot-meter-row">
            <span>Shot Meter</span>
            <strong data-testid="shot-meter-value">{shotMeterPercent}%</strong>
          </span>
          <div className="shot-meter-track" aria-hidden="true">
            <span className="shot-meter-fill" style={{ width: `${shotMeterPercent}%` }} />
            <span
              className="shot-meter-perfect-window"
              style={{
                left: `${perfectWindowStartPercent}%`,
                width: `${perfectWindowWidthPercent}%`,
              }}
            />
          </div>
          <small className="shot-meter-hint">
            {playerControlsEnabled
              ? shotMeterState.isCharging
                ? shotMeterState.isPerfect
                  ? "Perfect window"
                  : "Charging shot"
                : "Hold D, release to shoot"
              : "Shot meter activates during live player control"}
          </small>
        </div>
      )}

      {showShotMeter && (
        <div className={`stamina-meter ${staminaToneClass}`} data-testid="stamina-meter">
          <span className="stamina-meter-row">
            <span>
              Stamina: <strong data-testid="stamina-value">{activeStaminaPercent}%</strong>
            </span>
            <span data-testid="sprint-state">Sprint: {sprintStatusLabel}</span>
          </span>
          <div className="stamina-meter-track" aria-hidden="true">
            <span className="stamina-meter-fill" style={{ width: `${activeStaminaPercent}%` }} />
          </div>
        </div>
      )}

      {optionsPanel}

      <p className="help-text">{helpText}</p>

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
    </div>
  );
}
