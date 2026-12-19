import axios from "axios";
import { API_BASE_URL } from "./pgService";

const authConfig = () => ({
  headers: {
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  },
});

export const getOwnerRooms = async () => {
  const response = await axios.get(
    `${API_BASE_URL}/rooms/owner/my-rooms`,
    authConfig()
  );
  return response.data;
};

export const createRoom = async (roomData, photos = []) => {
  const formData = new FormData();
  Object.entries(roomData).forEach(([key, value]) => {
    formData.append(key, Array.isArray(value) ? JSON.stringify(value) : value);
  });
  photos.forEach((photo) => formData.append("images", photo));

  const response = await axios.post(
    `${API_BASE_URL}/rooms`,
    formData,
    authConfig()
  );
  return response.data;
};

export const updateRoom = async (roomId, roomData) => {
  const response = await axios.put(
    `${API_BASE_URL}/rooms/${roomId}`,
    roomData,
    authConfig()
  );
  return response.data;
};

export const deleteRoom = async (roomId) => {
  const response = await axios.delete(
    `${API_BASE_URL}/rooms/${roomId}`,
    authConfig()
  );
  return response.data;
};

export const uploadRoomImages = async (roomId, photos) => {
  const formData = new FormData();
  photos.forEach((photo) => formData.append("images", photo));
  const response = await axios.post(
    `${API_BASE_URL}/rooms/${roomId}/images`,
    formData,
    authConfig()
  );
  return response.data;
};

export const setRoomCoverImage = async (roomId, image) => {
  const response = await axios.patch(
    `${API_BASE_URL}/rooms/${roomId}/images/cover`,
    { image },
    authConfig()
  );
  return response.data;
};

export const deleteRoomImage = async (roomId, image) => {
  const response = await axios.delete(
    `${API_BASE_URL}/rooms/${roomId}/images`,
    { ...authConfig(), data: { image } }
  );
  return response.data;
};
