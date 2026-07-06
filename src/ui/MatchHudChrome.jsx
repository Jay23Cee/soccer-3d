import { GAME_STATES } from "../config/gameConfig";
import { clockLabel, formatClock } from "../app/appHelpers";
import { MATCH_EVENT_TYPES } from "../match/events";

function TeamFlag({ className = "", flagClass, testId }) {
  const composedClassName = ["team-flag", flagClass, className].filter(Boolean).join(" ");
  return <span className={composedClassName} aria-hidden="true" data-testid={testId} />;
}

export function BroadcastScoreboard({
  gameState,
  matchEvent,
  presentationMode = "primary",
  pulseType,
  teamOne,
  teamOneScore,
  teamTwo,
  teamTwoScore,
  timeLeft,
}) {
  const scoreboardClassName = [
    "broadcast-scoreboard",
    gameState === GAME_STATES.GOAL_SCORED || matchEvent?.type === MATCH_EVENT_TYPES.GOAL
      ? "is-goal"
      : "",
    matchEvent?.type === MATCH_EVENT_TYPES.HALFTIME ? "is-halftime" : "",
    gameState === GAME_STATES.ENDED || matchEvent?.type === MATCH_EVENT_TYPES.END
      ? "is-end"
      : "",
    presentationMode === "backup" ? "is-backup" : "",
    matchEvent?.type === MATCH_EVENT_TYPES.BOOST ? "is-boost" : "",
    matchEvent?.type === MATCH_EVENT_TYPES.SAVE ? "is-save" : "",
    pulseType === "kick" ? "is-kick" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={scoreboardClassName}
      data-testid="broadcast-scoreboard"
      data-presentation-mode={presentationMode}
      role="status"
      aria-live="polite"
    >
      <div className="team-panel team-left">
        <TeamFlag flagClass={teamOne.flagClass} testId="broadcast-team-one-flag" />
        <span className="team-name" title={teamOne.name}>
          {teamOne.shortName}
        </span>
        <span className="team-score-box" data-testid="score-team-one">
          {teamOneScore}
        </span>
      </div>

      <div className="match-clock">
        <span className="clock-label">{clockLabel(gameState)}</span>
        <span className="clock-time" data-testid="match-clock">
          {formatClock(timeLeft)}
        </span>
      </div>

      <div className="team-panel team-right">
        <TeamFlag flagClass={teamTwo.flagClass} testId="broadcast-team-two-flag" />
        <span className="team-name" title={teamTwo.name}>
          {teamTwo.shortName}
        </span>
        <span className="team-score-box" data-testid="score-team-two">
          {teamTwoScore}
        </span>
      </div>
    </div>
  );
}

export function MatchEventBanner({ event }) {
  if (!event) {
    return null;
  }

  if (event.type === MATCH_EVENT_TYPES.GOAL) {
    return (
      <p className="match-event-banner event-goal" data-testid="match-event-banner">
        {event.teamName.toUpperCase()} GOAL
      </p>
    );
  }

  if (event.type === MATCH_EVENT_TYPES.HALFTIME) {
    return (
      <p className="match-event-banner event-halftime" data-testid="match-event-banner">
        HALF-TIME
      </p>
    );
  }

  if (event.type === MATCH_EVENT_TYPES.OFFSIDE) {
    return (
      <p className="match-event-banner event-save" data-testid="match-event-banner">
        OFFSIDE
      </p>
    );
  }

  if (event.type === MATCH_EVENT_TYPES.BOOST) {
    return (
      <p className="match-event-banner event-boost" data-testid="match-event-banner">
        {event.label.toUpperCase()} BOOST x{event.comboMultiplier.toFixed(2)}
      </p>
    );
  }

  if (event.type === "perfect_shot") {
    return (
      <p className="match-event-banner event-perfect" data-testid="match-event-banner">
        PERFECT SHOT
      </p>
    );
  }

  if (event.type === MATCH_EVENT_TYPES.SAVE) {
    return (
      <p className="match-event-banner event-save" data-testid="match-event-banner">
        {event.teamName.toUpperCase()} SAVE
      </p>
    );
  }

  return (
    <p className="match-event-banner event-end" data-testid="match-event-banner">
      FULL TIME
    </p>
  );
}
