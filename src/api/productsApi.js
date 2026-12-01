import apiClient, { unwrapData } from "./apiClient";

export const getProducts = async () => {
  const response = await apiClient.get("/products");
  return unwrapData(response);
};

export const createProduct = async (productData) => {
  const sanitized = {
    name: productData.name?.trim(),
    description: productData.description?.trim(),
    modelNumber: productData.modelNumber?.trim(),
  };
  const response = await apiClient.post("/products", sanitized);
  return unwrapData(response);
};

export const updateProduct = async (productId, productData) => {
  const sanitized = {
    name: productData.name?.trim(),
    description: productData.description?.trim(),
    modelNumber: productData.modelNumber?.trim(),
  };
  const response = await apiClient.put(`/products/${productId}`, sanitized);
  return unwrapData(response);
};

export const deleteProduct = async (productId) => {
  const response = await apiClient.delete(`/products/${productId}`);
  return unwrapData(response);
};
