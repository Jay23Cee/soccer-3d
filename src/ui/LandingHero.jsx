import React from "react";

function LandingHero({ appTitle = "Game", children, mode = "title" }) {
  return (
    <section
      className={`landing-screen is-${mode}`}
      data-testid="landing-hero"
      aria-label={`${appTitle} landing screen`}
    >
      {children}
    </section>
  );
}

export default LandingHero;
