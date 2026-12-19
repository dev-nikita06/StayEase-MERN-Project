import {useAuth} from "../../context/AuthContext"; 
import "./Profile.css";

function Profile() {
  const { user } = useAuth();

  if (!user) {
    return <p>Loading profile...</p>;
  }

  const initials = user.name
    ? user.name.charAt(0).toUpperCase()
    : "T";

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h2>My Profile</h2>
          <p>Manage your personal information.</p>
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-avatar">
          {initials}
        </div>

        <h3>{user.name || "Name not available"}</h3>
        <span className="profile-role">Tenant</span>

        <div className="profile-details">
          <div>
            <label>Full Name</label>
            <p>{user.name || "Not available"}</p>
          </div>

          <div>
            <label>Email Address</label>
            <p>{user.email || "Not available"}</p>
          </div>

          <div>
            <label>Phone Number</label>
            <p>{user.phone || "Not available"}</p>
          </div>

          <div>
            <label>Account Role</label>
            <p>{user.role || "Tenant"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Profile;