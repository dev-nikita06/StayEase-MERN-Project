import "./WhyChooseUs.css";
import {
  ShieldCheck,
  BadgeIndianRupee,
  CalendarCheck,
  Wallet,
} from "lucide-react";

const features = [
  {
    icon: <ShieldCheck />,
    title: "100% Verified PGs",
    description:
      "Every Property is physcially audited by our operatiions team for food quality, hygienic bathrooms, and real safety.",
  },
  {
    icon: <BadgeIndianRupee />,
    title: "Zero Brokerage",
    description:
      "Book directly at real owner prices without shady third-party agent charges or unexpected hidden maintenance fees.",
  },
  {
    icon: <CalendarCheck />,
    title: "Easy Instant Booking",
    description:
      "Take a 360 virtual tour select speific bed and floor, and lock your room in under two minutes.",
  },
  {
    icon: <Wallet />,
    title: "Secure Payments",
    description:
      "Automated monthly UPI auto-debits digital security deposits, and downloadable instant rent receipts for tax claims.",
  },
];

function WhyChooseUs() {
  return (
    <section className="why-choose-us">
      <div className="why-heading">
        <span className="section-label">WHY STAYEASE?</span>

        <h2>
          Finding your next home,
          <span> made easier.</span>
        </h2>

        <p>
          A simpler way for tenants to discover PGs and for owners
          to manage everyday accommodation needs.
        </p>
      </div>

      <div className="features-grid"> 
        {features.map((feature) => (
          <article className="feature-card" key={feature.title}>
            <div className="feature-icon">{feature.icon}</div>

            <h3>{feature.title}</h3>

            <p>{feature.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default WhyChooseUs;