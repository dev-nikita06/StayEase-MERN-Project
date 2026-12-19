
import "./Hero.css";

function Hero() {
  

  return (
    <section className="hero">
      <div className="hero-content">
        <span className="hero-badge">
          NO BROKERAGE . 100% VERIFIED STAYS
        </span>

        <h1>
          Find a PG that feels
          <span> like home.</span>
        </h1>

        <p>
          Discover comfortable, affordable, verified PGs and hostels
          near your college or workspace with biometric safety and zero hassle.
        </p>

       </div>
      <div className="hero-visual">
        <img
          src="https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85"
          alt="Comfortable and welcoming accommodation"
        />

        <div className="hero-floating-card">
          <span className="floating-icon">⌂</span>
          <div>
            <strong>Your space, your comfort</strong>
            <p>Find a place to call home.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
