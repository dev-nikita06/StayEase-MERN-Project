import { Link } from "react-router-dom";
import "./OwnerDashboard.css";

function OwnerDashboard() {
  return (
    <main className="owner-dashboard">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-label">OWNER PANEL</p>
          <h1>Welcome to your Dashboard</h1>
          <p>Manage your PG listings and room availability.</p>
        </div>

        <Link to="/owner/add-pg" className="add-pg-btn">
          + Add New PG
        </Link>
      </div>

      <section className="dashboard-stats">
        <div className="dashboard-stat-card">
          <h3>My PGs</h3>
          <p>Manage your properties</p>
        </div>

        <div className="dashboard-stat-card">
          <h3>Rooms</h3>
          <p>Manage room availability</p>
        </div>

        <div className="dashboard-stat-card">
          <h3>Reviews</h3>
          <p>View tenant feedback</p>
        </div>
      </section>

      <section className="my-pgs-section">
        <div className="section-heading">
          <h2>My PG Listings</h2>
          <Link to="/owner/add-pg">Add PG</Link>
        </div>

        <div className="empty-pgs">
          <h3>Your properties will appear here</h3>
          <p>
            Add your first PG to start managing your property
            and room availability.
          </p>

          <Link to="/owner/add-pg" className="add-pg-btn">
            Add Your First PG
          </Link>
        </div>
      </section>
    </main>
  );
}

export default OwnerDashboard;