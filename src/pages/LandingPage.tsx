import { Link } from 'react-router-dom';

/**
 * Public marketing landing page at "/".
 *
 * Visible only to unauthenticated visitors — `PublicHome` redirects signed-in
 * users straight into the app, so this component never calls any authenticated
 * API. It is intentionally self-contained: it does NOT render the app shell
 * (`Layout`), so the chrome here is the marketing chrome — wordmark, log-in /
 * register CTAs, and a real public footer.
 *
 * The visual language reuses the design tokens from `global.css` (Fraunces +
 * Inter, terracotta/plum palette, warm cream surfaces, the same eyebrow and
 * button conventions used inside the product) so the journey from marketing
 * to product feels like one continuous brand, not two stitched things.
 */
export default function LandingPage() {
  return (
    <div className="landing">
      {/* ---------- Public header / sticky nav ---------- */}
      <header className="landing__nav" role="banner">
        <Link to="/" className="app-shell__brand" aria-label="Kindred — home">
          Kindred
        </Link>
        <nav className="landing__nav-links" aria-label="Primary">
          <Link to="/login" className="landing__nav-link">
            Log in
          </Link>
          <Link to="/register" className="btn btn--primary landing__nav-cta">
            Get started
          </Link>
        </nav>
      </header>

      <main id="main" className="landing__main">
        {/* ---------- Hero ---------- */}
        <section className="landing__hero" aria-labelledby="hero-title">
          <p className="eyebrow">A different kind of dating app — for Sri Lanka</p>
          <h1 id="hero-title" className="landing__headline">
            Serious relationships,
            <br />
            <span className="landing__headline-em">chosen by you.</span>
          </h1>
          <p className="landing__sub">
            Kindred is a calm, private place to meet people you might actually
            build a life with — guided by relationship science, not endless
            swiping or family pressure.
          </p>
          <div className="landing__cta-row">
            <Link to="/register" className="btn btn--primary landing__cta-primary">
              Get started
            </Link>
            <Link to="/login" className="landing__cta-secondary">
              Already have an account? Sign in
            </Link>
          </div>
          <p className="landing__hero-foot">
            Free to join. Your photos and identity stay private until you choose
            otherwise.
          </p>
        </section>

        {/* ---------- How it works ---------- */}
        <section className="landing__section" aria-labelledby="how-title">
          <header className="landing__section-head">
            <p className="eyebrow">How it works</p>
            <h2 id="how-title" className="landing__section-title">
              Three steps. No tricks.
            </h2>
          </header>
          <ol className="landing__steps">
            <li className="landing__step">
              <span className="landing__step-num">01</span>
              <h3 className="landing__step-title">Take a science-based assessment</h3>
              <p className="landing__step-body">
                A short, validated attachment questionnaire — about ten minutes,
                honest answers only. It builds a private picture of how you tend
                to relate to a partner.
              </p>
            </li>
            <li className="landing__step">
              <span className="landing__step-num">02</span>
              <h3 className="landing__step-title">
                Meet a small, considered set each day
              </h3>
              <p className="landing__step-body">
                No endless feed. A handful of people we think you'd genuinely
                fit with — each shown with a plain-language note explaining{' '}
                <em>why</em> the two of you might work.
              </p>
            </li>
            <li className="landing__step">
              <span className="landing__step-num">03</span>
              <h3 className="landing__step-title">
                Chat, with a coach in your corner
              </h3>
              <p className="landing__step-body">
                When you match, you can talk. And an AI relationship coach is
                quietly available whenever a conversation feels stuck, sensitive,
                or worth thinking through.
              </p>
            </li>
          </ol>
        </section>

        {/* ---------- Why different ---------- */}
        <section className="landing__section landing__section--alt" aria-labelledby="why-title">
          <header className="landing__section-head">
            <p className="eyebrow">Why Kindred is different</p>
            <h2 id="why-title" className="landing__section-title">
              Built for how you actually want to meet someone.
            </h2>
          </header>
          <ul className="landing__values">
            <li className="landing__value">
              <h3 className="landing__value-title">Psychological matching</h3>
              <p className="landing__value-body">
                We match on attachment style — how people connect, communicate,
                and handle closeness. Not on selfies and one-line bios.
              </p>
            </li>
            <li className="landing__value">
              <h3 className="landing__value-title">Privacy &amp; discretion by design</h3>
              <p className="landing__value-body">
                You're never browsable to the public. Photos can stay blurred
                until you both like each other. Your raw answers and scores are
                never shown to anyone else.
              </p>
            </li>
            <li className="landing__value">
              <h3 className="landing__value-title">Intentional, not addictive</h3>
              <p className="landing__value-body">
                A small daily set instead of an endless scroll. Quality over
                volume — designed to be closed, not stared at.
              </p>
            </li>
            <li className="landing__value">
              <h3 className="landing__value-title">Built for Sri Lanka</h3>
              <p className="landing__value-body">
                Trilingual intent — Sinhala, Tamil, English — and tuned to the
                local reality of dating in your 20s and 30s here, not imported
                wholesale from somewhere else.
              </p>
            </li>
          </ul>
        </section>

        {/* ---------- The science ---------- */}
        <section className="landing__science" aria-labelledby="science-title">
          <div className="landing__science-inner">
            <p className="eyebrow landing__science-eyebrow">The science</p>
            <h2 id="science-title" className="landing__science-title">
              Built on a well-studied model of how adults relate.
            </h2>
            <p className="landing__science-body">
              Kindred's compatibility engine is grounded in adult attachment
              theory — the same framework used in decades of relationship
              research. We use a short version of the{' '}
              <strong>Experiences in Close Relationships — Relationship
              Structures (ECR-RS)</strong> questionnaire to understand how you
              tend to handle closeness, distance, and reassurance, and we match
              with people whose patterns are likely to fit yours.
            </p>
            <p className="landing__science-body landing__science-body--muted">
              It's not a personality test or a horoscope. It's a careful,
              honest read of how you connect — kept private to you, and
              translated into plain language when it shows up in the app.
            </p>
          </div>
        </section>

        {/* ---------- Final CTA ---------- */}
        <section className="landing__final" aria-labelledby="final-title">
          <h2 id="final-title" className="landing__final-title">
            Ready when you are.
          </h2>
          <p className="landing__final-sub">
            Take ten minutes. See who you might actually fit with.
          </p>
          <div className="landing__cta-row landing__cta-row--center">
            <Link to="/register" className="btn btn--primary landing__cta-primary">
              Get started
            </Link>
            <Link to="/login" className="landing__cta-secondary">
              Sign in
            </Link>
          </div>
        </section>
      </main>

      {/* ---------- Footer ---------- */}
      <footer className="landing__footer" role="contentinfo">
        <div className="landing__footer-inner">
          <div className="landing__footer-brand">
            <Link to="/" className="app-shell__brand" aria-label="Kindred — home">
              Kindred
            </Link>
            <p className="landing__footer-tag">
              Relationship intelligence for Sri Lanka.
            </p>
          </div>
          <nav className="landing__footer-nav" aria-label="Footer">
            <Link to="/">About</Link>
            <Link to="/">Privacy</Link>
            <Link to="/">Contact</Link>
          </nav>
        </div>
        <div className="landing__footer-bottom">
          <p className="landing__footer-fineprint">
            © {new Date().getFullYear()} Kindred. Made with care.
          </p>
          <Link to="/register" className="landing__footer-cta">
            Get started →
          </Link>
        </div>
      </footer>
    </div>
  );
}
