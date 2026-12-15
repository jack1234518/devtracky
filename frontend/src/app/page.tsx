import Link from "next/link";

const features = [
  { icon: "▦", title: "Organize projects", text: "Keep each project’s goals, status and work in one clear place instead of scattering details across different tools." },
  { icon: "✓", title: "Manage tasks", text: "Break projects into actionable tasks, set priorities and due dates, and update work as it moves forward." },
  { icon: "◷", title: "Stay ahead of deadlines", text: "See what is due and identify overdue work so important tasks do not quietly slip through the cracks." },
  { icon: "↗", title: "Understand progress", text: "Use project progress and task completion indicators to see how much work is done and what still needs attention." },
  { icon: "⌕", title: "Find work quickly", text: "Search and filter your tasks to focus on the work that matters right now." },
  { icon: "◇", title: "One focused workspace", text: "Bring project planning and day-to-day execution together in a simple workspace designed to keep you moving." },
];

export default function LandingPage() {
  return (
    <main className="landing">
      <nav className="landing-nav">
        <Link href="/" className="landing-brand"><span className="landing-mark">D</span> devtrack<span className="landing-gradient">.</span></Link>
        <div className="landing-links"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#about">About</a></div>
        <div className="landing-actions"><Link className="landing-login" href="/login">Log in</Link><Link className="landing-cta" href="/register">Get started <span aria-hidden="true"> →</span></Link></div>
      </nav>

      <section className="landing-hero" id="about">
        <div>
          <div className="landing-kicker"><i /> YOUR WORK, IN MOTION</div>
          <h1>Turn plans into <span className="landing-gradient">progress.</span></h1>
          <p>DevTrack is a project and task management workspace that helps you organize projects, stay on top of deadlines and understand your progress — all in one place.</p>
          <div className="landing-hero-buttons"><Link className="landing-cta" href="/register">Create your free workspace →</Link><a className="landing-secondary" href="#how-it-works">See how it works ↓</a></div>
          <div className="landing-proof"><span>Projects in one place</span><span>Clear task ownership</span><span>Progress you can see</span></div>
        </div>
        <div className="landing-visual" aria-label="Illustration of a DevTrack project dashboard">
          <div className="landing-orbit" />
          <div className="landing-preview">
            <div className="landing-preview-top"><strong>Workspace overview</strong><span className="landing-live">● LIVE PREVIEW</span></div>
            <div className="landing-preview-label">PROJECT HEALTH</div><h3>Make progress visible.</h3>
            <div className="landing-bars">
              <div className="landing-bar-row"><span>Website redesign</span><b>82%</b><div className="landing-bar"><i style={{ width: "82%" }} /></div></div>
              <div className="landing-bar-row"><span>API development</span><b>64%</b><div className="landing-bar"><i style={{ width: "64%" }} /></div></div>
              <div className="landing-bar-row"><span>Portfolio launch</span><b>38%</b><div className="landing-bar"><i style={{ width: "38%" }} /></div></div>
            </div>
            <div className="landing-preview-label">YOUR DAILY FOCUS</div><div style={{ color: "#dbe4fb", fontSize: 12 }}>✓ Review project requirements</div><div style={{ color: "#dbe4fb", fontSize: 12, marginTop: 10 }}>◷ Finish API documentation</div>
          </div>
          <div className="landing-float-card landing-float-one">Tasks completed<strong>↗ Stay on track</strong></div>
          <div className="landing-float-card landing-float-two">Project progress<strong>Visual. Simple. Clear.</strong></div>
        </div>
      </section>

      <section className="landing-section" id="features"><div className="landing-section-inner">
        <div className="landing-section-heading"><small>WHAT YOU CAN DO</small><h2>Everything you need to keep work moving</h2><p>Whether you are managing a personal project, coursework or a development team, DevTrack helps turn a big goal into manageable steps.</p></div>
        <div className="landing-feature-grid">{features.map((feature) => <article className="landing-feature" key={feature.title}><div className="landing-feature-icon">{feature.icon}</div><h3>{feature.title}</h3><p>{feature.text}</p></article>)}</div>
      </div></section>

      <section className="landing-section" id="how-it-works"><div className="landing-section-inner">
        <div className="landing-section-heading"><small>GETTING STARTED</small><h2>New to DevTrack? Start here.</h2><p>You do not need a complicated setup. Follow these simple steps to get your workspace working for you.</p></div>
        <div className="landing-steps"><article className="landing-step"><b>STEP 01</b><h3>Create an account</h3><p>Register with your email and sign in to your personal workspace.</p></article><article className="landing-step"><b>STEP 02</b><h3>Create a project</h3><p>Give your project a name and description, then choose its current status.</p></article><article className="landing-step"><b>STEP 03</b><h3>Add tasks</h3><p>Break the project into tasks. Set priorities, descriptions and due dates.</p></article><article className="landing-step"><b>STEP 04</b><h3>Track and update</h3><p>Complete tasks, adjust plans and use progress indicators to see how you are doing.</p></article></div>
      </div></section>

      <section className="landing-bottom"><h2>Ready to make your next project happen?</h2><p>Set up your workspace and turn your next idea into a series of clear, trackable steps.</p><Link className="landing-cta" href="/register">Get started with DevTrack →</Link></section>
      <footer className="landing-footer"><Link href="/" className="landing-brand"><span className="landing-mark">D</span> devtrack<span className="landing-gradient">.</span></Link><span>Plan clearly. Work consistently. Track your progress.</span></footer>
    </main>
  );
}
