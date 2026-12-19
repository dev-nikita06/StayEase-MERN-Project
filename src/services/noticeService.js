
import axios from "axios";

const API_URL = "http://localhost:5000/api/notices";

// Fetch notices for the logged-in tenant
export const getTenantNotices = async () => {
  const token = localStorage.getItem("token");

  const response = await axios.get(
    `${API_URL}/tenant/my-notices`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};
