function HalftimeOverlay({
  canSkip = false,
  matchStats,
  onSkip,
  skipLabel = "Skip Halftime (Space)",
  teamOne,
  teamOneScore,
  teamTwo,
  teamTwoScore,
}) {
  const teamOnePossession = Math.round((matchStats?.possession?.teamOne || 0) * 100);
  const teamTwoPossession = 100 - teamOnePossession;

  return (
    <section className="halftime-overlay" data-testid="halftime-overlay" aria-live="polite">
      <p className="halftime-kicker">Match Break</p>
      <h2>Halftime</h2>
      <p className="halftime-scoreline" data-testid="halftime-scoreline">
        <strong>{teamOne.shortName}</strong> {teamOneScore} - {teamTwoScore}{" "}
        <strong>{teamTwo.shortName}</strong>
      </p>
      <div className="halftime-stats" data-testid="halftime-stats">
        <p>
          Shots {matchStats?.shots?.teamOne || 0} - {matchStats?.shots?.teamTwo || 0}
        </p>
        <p>
          Possession {teamOnePossession}% - {teamTwoPossession}%
        </p>
      </div>
      <button
        type="button"
        className="btn-primary halftime-skip-button"
        data-testid="skip-halftime-button"
        onClick={onSkip}
        disabled={!canSkip}
      >
        {canSkip ? skipLabel : "Halftime Starting..."}
      </button>
    </section>
  );
}

export default HalftimeOverlay;
