function TeamFlag({ className = "", flagClass, testId }) {
  const composedClassName = ["team-flag", flagClass, className].filter(Boolean).join(" ");
  return <span className={composedClassName} aria-hidden="true" data-testid={testId} />;
}

function EndMatchPresentation({
  highlightCount,
  onRestartMatch,
  onWatchHighlights,
  teamOne,
  teamOneScore,
  teamTwo,
  teamTwoScore,
}) {
  const highlightLabel = `${highlightCount} goal highlight${highlightCount === 1 ? "" : "s"} ready`;

  return (
    <div className="full-time-presentation" data-testid="full-time-presentation">
      <div className="full-time-presentation-backdrop" aria-hidden="true" />

      <section
        className="full-time-card"
        data-testid="full-time-end-card"
        data-layout="screen-modal"
        aria-label="Full Time"
      >
        <div className="full-time-card-header">
          <p className="full-time-card-kicker">Full Time</p>
          <p className="full-time-card-caption">Final score</p>
        </div>

        <h2 className="full-time-card-title" data-testid="full-time-card-title">
          Match Ended
        </h2>

        <div className="full-time-card-scoreline">
          <div className="full-time-card-team" data-testid="full-time-team-one">
            <div className="full-time-card-team-header">
              <TeamFlag
                flagClass={teamOne.flagClass}
                className="team-flag-large"
                testId="full-time-team-one-flag"
              />
              <div className="full-time-card-team-labels">
                <span className="full-time-card-team-name">{teamOne.name}</span>
                <span className="full-time-card-team-short">{teamOne.shortName}</span>
              </div>
            </div>
            <strong className="full-time-card-score" data-testid="full-time-team-one-score">
              {teamOneScore}
            </strong>
          </div>

          <div className="full-time-card-divider" aria-hidden="true">
            -
          </div>

          <div className="full-time-card-team" data-testid="full-time-team-two">
            <div className="full-time-card-team-header">
              <TeamFlag
                flagClass={teamTwo.flagClass}
                className="team-flag-large"
                testId="full-time-team-two-flag"
              />
              <div className="full-time-card-team-labels">
                <span className="full-time-card-team-name">{teamTwo.name}</span>
                <span className="full-time-card-team-short">{teamTwo.shortName}</span>
              </div>
            </div>
            <strong className="full-time-card-score" data-testid="full-time-team-two-score">
              {teamTwoScore}
            </strong>
          </div>
        </div>

        <div className="full-time-card-actions">
          <p className="full-time-card-copy">
            {highlightCount > 0 ? highlightLabel : "No archived goal highlights in this match"}
          </p>

          {highlightCount > 0 ? (
            <button
              className="full-time-card-button"
              data-testid="watch-highlights-button"
              onClick={onWatchHighlights}
              type="button"
            >
              Watch Highlights
            </button>
          ) : null}

          <button
            className="full-time-card-button is-secondary"
            data-testid="restart-match-button"
            onClick={onRestartMatch}
            type="button"
          >
            Restart Match
          </button>
        </div>
      </section>
    </div>
  );
}

export default function EndMatchFlow(props) {
  return <EndMatchPresentation {...props} />;
}
