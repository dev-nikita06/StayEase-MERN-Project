import axios from "axios";

const API_URL = "http://localhost:5000/api";

const getAuthConfig = () => {
  const token = localStorage.getItem("token");

  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

// Get all payment submissions for the owner's PGs
export const getOwnerPayments = async () => {
  const response = await axios.get(
    `${API_URL}/payments/owner`,
    getAuthConfig()
  );

  return response.data;
};

// Approve or reject a payment
export const updatePaymentStatus = async (
  paymentId,
  status,
  ownerResponse = ""
) => {
  const response = await axios.patch(
    `${API_URL}/payments/${paymentId}/status`,
    { status, ownerResponse },
    getAuthConfig()
  );

  return response.data;
};

export const getPaymentReceipt = async (paymentId) => {
  const response = await axios.get(
    `${API_URL}/payments/${paymentId}/receipt`,
    {
      ...getAuthConfig(),
      responseType: "blob",
    }
  );

  return URL.createObjectURL(response.data);
};


export const submitTenantPayment = async (formData) => {
  const response = await axios.post(
    `${API_URL}/payments`,
    formData,
    getAuthConfig()
  );

  return response.data;
};

// Get payment history for the logged-in tenant
export const getMyPayments = async () => {
  const response = await axios.get(
    `${API_URL}/payments/my`,
    getAuthConfig()
  );

  return response.data;
};