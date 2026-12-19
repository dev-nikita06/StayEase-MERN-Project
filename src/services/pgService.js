import axios from "axios";

export const API_ORIGIN =
  (import.meta.env.VITE_API_URL || "http://localhost:5000")
    .replace(/\/api\/?$/, "")
    .replace(/\/$/, "");

export const API_BASE_URL = `${API_ORIGIN}/api`;

export const getMediaUrl = (path) => {
  if (
    !path ||
    typeof path !== "string" ||
    /^(https?:|data:|blob:)/i.test(path)
  ) {
    return path || "";
  }

  return `${API_ORIGIN}/${path.replace(/^\/+/, "")}`;
};

export const getPGs = async (params = {}) => {
  const response = await axios.get(`${API_BASE_URL}/pgs`, {
    params,
  });

  return response.data;
};

// Fetch one PG using its ID
export const getPGById = async (id) => {
  const response = await axios.get(
    `${API_BASE_URL}/pgs/${id}`
  );

  return response.data;
};

export const getOwnerPGs = async () => {
  const token = localStorage.getItem("token");

  const response = await axios.get(
    `${API_BASE_URL}/pgs/owner/my-pgs`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};

export const createPG = async (pgData) => {
  const token = localStorage.getItem("token");
  const response = await axios.post(`${API_BASE_URL}/pgs`, pgData, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};

export const updatePGRules = async (pgId, rules) => {
  const token = localStorage.getItem("token");

  const response = await axios.patch(
    `${API_BASE_URL}/pgs/${pgId}/rules`,
    { rules },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};


// Upload multiple PG photos

// Upload multiple PG images
export const uploadPGImages = async (pgId, files) => {
  const token = localStorage.getItem("token");

  const formData = new FormData();

  files.forEach((file) => {
    formData.append("images", file);
  });

  const response = await axios.post(
    `${API_BASE_URL}/pgs/${pgId}/images`,
    formData,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};

export const setPGCoverImage = async (pgId, image) => {
  const token = localStorage.getItem("token");
  const response = await axios.patch(
    `${API_BASE_URL}/pgs/${pgId}/images/cover`,
    { image },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return response.data;
};

export const deletePGImage = async (pgId, image) => {
  const token = localStorage.getItem("token");
  const response = await axios.delete(
    `${API_BASE_URL}/pgs/${pgId}/images`,
    {
      data: { image },
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return response.data;
};


