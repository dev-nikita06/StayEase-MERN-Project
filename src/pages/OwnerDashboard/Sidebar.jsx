
import { NavLink } from "react-router-dom";
import "./Sidebar.css";
import {
  LayoutDashboard,
  Building2,
  BedDouble,
  CalendarCheck,
  Wallet,
  Bell,
  Star,
  MessageCircleWarning,
  FileCheck2,
} from "lucide-react";

function Sidebar({ onLogout }) {
  const menuItems = [
  {
    label: "Overview",
    path: "/owner/dashboard",
    icon: <LayoutDashboard size={20} />,
    end: true,
  },
  {
    label: "My PG Listings",
    path: "/owner/dashboard/pgs",
    icon: <Building2 size={20} />,
  },
  {
    label: "Room Management",
    path: "/owner/dashboard/rooms",
    icon: <BedDouble size={20} />,
  },
  {
    label: "Bookings",
    path: "/owner/dashboard/bookings",
    icon: <CalendarCheck size={20} />,
  },
  {
    label: "Payments",
    path: "/owner/dashboard/payments",
    icon: <Wallet size={20} />,
  },
  {
    label: "Notices",
    path: "/owner/dashboard/notices",
    icon: <Bell size={20} />,
  },
  {
    label: "Reviews",
    path: "/owner/dashboard/reviews",
    icon: <Star size={20} />,
  },
  {
    label: "Complaints",
    path: "/owner/dashboard/complaints",
    icon: <MessageCircleWarning size={20} />,
  },
  {
    label: "Document Verification",
    path: "/owner/dashboard/document-verification",
    icon: <FileCheck2 size={20} />,
  },
  
  
];
  

  return (
    <aside className="owner-sidebar">
      <div className="sidebar-logo">
        <h2>
          Stay<span>Ease</span>
        </h2>
        <p>OWNER PANEL</p>
      </div>

      <nav className="sidebar-navigation">
        {menuItems.map((item) => (
          <NavLink
            key={item.label}
            to={item.path}
            end={item.end || false}
            className={({ isActive }) =>
              isActive ? "sidebar-link active" : "sidebar-link"
            }
          >
            <span className="sidebar-icon">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-settings">
          <span className="sidebar-icon">⚙</span>
          Settings
        </div>

        <button
          type="button"
          className="sidebar-logout"
          onClick={onLogout}
        >
          <span className="sidebar-icon">↪</span>
          Logout
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
