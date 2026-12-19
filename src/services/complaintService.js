
import axios from "axios";

const API_URL = "http://localhost:5000/api/complaints";

// Tenant submits a complaint
export const createComplaint = async (complaintData) => {
  const token = localStorage.getItem("token");

  const response = await axios.post(API_URL, complaintData, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return response.data;
};

// Tenant fetches their complaints
export const getMyComplaints = async () => {
  const token = localStorage.getItem("token");

  const response = await axios.get(`${API_URL}/my`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return response.data;
};


// Owner fetches complaints for their PGs
export const getOwnerComplaints = async () => {
  const token = localStorage.getItem("token");

  const response = await axios.get(API_URL, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return response.data;
};

// Owner updates complaint status and response
export const updateComplaint = async (
  complaintId,
  status,
  ownerResponse
) => {
  const token = localStorage.getItem("token");

  const response = await axios.patch(
    `${API_URL}/${complaintId}/status`,
    { status, ownerResponse },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};
