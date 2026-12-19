
import axios from "axios";

const API_URL = "http://localhost:5000/api/documentation";

const getAuthConfig = () => {
  const token = localStorage.getItem("token");

  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

// Fetch tenant documentation submissions for owner
export const getOwnerDocumentation = async () => {
  const response = await axios.get(
    `${API_URL}/owner/submissions`,
    getAuthConfig()
  );

  return response.data;
};

export const getSignedForm = async (documentationId) => {
  try {
    const response = await axios.get(
      `${API_URL}/owner/${documentationId}/signed-form`,
      {
        ...getAuthConfig(),
        responseType: "blob",
      }
    );

    return URL.createObjectURL(response.data);
  } catch (error) {
    let message =
      error.response?.data?.message ||
      error.message ||
      "Unable to retrieve the signed form.";

    if (error.response?.data instanceof Blob) {
      try {
        const responseBody = JSON.parse(await error.response.data.text());
        message = responseBody.message || message;
      } catch {
        // Keep the original request error when the response is not JSON.
      }
    }

    throw new Error(message, { cause: error });
  }
};

export const getMyDocumentationStatus = async () => {
  const response = await axios.get(`${API_URL}/my-status`, getAuthConfig());
  return response.data;
};

export const submitDocumentation = async (bookingId, formData) => {
  const response = await axios.post(
    `${API_URL}/${bookingId}/submit`,
    formData,
    getAuthConfig()
  );
  return response.data;
};

export const updateOwnerChecklist = async (documentationId, updates) => {
  const response = await axios.patch(
    `${API_URL}/owner/${documentationId}/checklist`,
    updates,
    getAuthConfig()
  );
  return response.data;
};

export const approveDocumentation = async (documentationId) => {
  const response = await axios.patch(
    `${API_URL}/owner/${documentationId}/approve`,
    {},
    getAuthConfig()
  );
  return response.data;
};

export const requestDocumentationCorrection = async (
  documentationId,
  ownerNote
) => {
  const response = await axios.patch(
    `${API_URL}/owner/${documentationId}/correction`,
    { ownerNote },
    getAuthConfig()
  );
  return response.data;
};
