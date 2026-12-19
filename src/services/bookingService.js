
import axios from "axios";

const API_URL = "http://localhost:5000/api/bookings";

export const getOwnerBookings = async () => {
  const token = localStorage.getItem("token");

  const response = await axios.get(
    `${API_URL}/owner/my-bookings`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};



export const updateBookingStatus = async (
  bookingId,
  status,
  ownerResponse = ""
) => {
  const token = localStorage.getItem("token");

  const response = await axios.patch(
    `${API_URL}/${bookingId}/status`,
    {
      status,
      ownerResponse,
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};

// Fetch bookings of the logged-in tenant
export const getMyBookings = async () => {
  const token = localStorage.getItem("token");

  const response = await axios.get(
    `${API_URL}/my-bookings`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};




export const createBooking = async (bookingData) => {
  const token = localStorage.getItem("token");

  try {
    const response = await axios.post(
      `${API_URL}`,
      bookingData,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("Booking API error:", error.response?.data);
    throw error;
  }
};



// Cancel a pending booking request (Tenant)
export const cancelBooking = async (bookingId) => {
  const token = localStorage.getItem("token");

  const response = await axios.patch(
    `${API_URL}/${bookingId}/cancel`,
    {},
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};



