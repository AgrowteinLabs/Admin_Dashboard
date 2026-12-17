import apiClient, { unwrapData } from "./apiClient";

export const getSensors = async () => {
  const response = await apiClient.get("/sensors");
  return unwrapData(response);
};

export const createSensor = async (sensorData) => {
  const response = await apiClient.post("/sensors", sensorData);
  return unwrapData(response);
};

export const updateSensor = async (sensorId, sensorData) => {
  const response = await apiClient.put(`/sensors/${sensorId}`, sensorData);
  return unwrapData(response);
};

export const deleteSensor = async (sensorId) => {
  const response = await apiClient.delete(`/sensors/${sensorId}`);
  return unwrapData(response);
};
