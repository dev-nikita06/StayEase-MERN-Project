
import { Link } from "react-router-dom";
import "./Footer.css";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-container">

        {/* Brand */}
        <div className="footer-brand">
          <h2>StayEase</h2>
          <h4>Find your space. Feel at home.</h4>
          <p>
            Making PG living easier, safer and more convenient
            for tenants and PG owners.
          </p>
        </div>

        {/* Quick Links */}
        <div className="footer-links">
          <h3>Explore</h3>
          <Link to="/">Home</Link>
          <Link to="/listings">Find PG</Link>
        </div>

        {/* User Links */}
        <div className="footer-links">
          <h3>For Users</h3>
          <Link to="/login">Login</Link>
          <Link to="/register">Get Started</Link>
        </div>

        {/* Contact */}
        <div className="footer-contact">
          <h3>Contact Us</h3>
          <p>Have questions about StayEase?</p>
          <a href="mailto:support@stayease.com">
            support@stayease.com
          </a>
        </div>

      </div>

      <div className="footer-bottom">
        <p>
          © {new Date().getFullYear()} StayEase.
          All rights reserved.
        </p>

        <div>
          <span>Privacy Policy</span>
          <span>Terms & Conditions</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
