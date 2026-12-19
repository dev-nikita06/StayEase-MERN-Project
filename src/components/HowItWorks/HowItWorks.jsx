import {
  Search,
  ClipboardCheck,
  CalendarCheck,
  KeyRound,
} from "lucide-react";

import "./HowItWorks.css";

const steps = [
  {
    icon: Search,
    title: "Search & Filter",
    description:
      "Filter stays by distance from your college or IT park, monthly Budget, food preference, and room sharing type.",
  },
  {
    icon: ClipboardCheck,
    title: "Compare Rooms",
    description:
      "Check authentic high-res room ohotos, menu timetables, verified resident reviews, and schedule virtual live walkthroughs.",
  },
  {
    icon: CalendarCheck,
    title: "Request & Reserve",
    description:
      "Pick your desired bed position, review the digital agreement, and lock the room by paying a minimal token amount safety.",
  },
  {
    icon: KeyRound,
    title: "Complete KYC & Move In",
    description:
      "Finish 60-second Aadhaar verification on the app, receive smart door lock credientials, and walk right in.",
  },
];

function HowItWorks() {
  return (
    <section className="why-choose-us how-it-works">
      <div className="why-heading">
        <span className="section-label">HOW IT WORKS</span>

        <h2>
          Your next stay in
          <span> 4 simple steps.</span>
        </h2>

        <p>
          From searching to settling in, StayEase makes finding your
          next PG simple and convenient.
        </p>
      </div>

      <div className="features-grid">
        {steps.map((step, index) => {
          const Icon = step.icon;

          return (
            <article className="feature-card step-card" key={step.title}>
              <div className="step-number">
                 0{index + 1}
              </div>

              <div className="feature-icon">
                <Icon size={28} strokeWidth={1.8} />
              </div>

              <h3>{step.title}</h3>

              <p>{step.description}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default HowItWorks;