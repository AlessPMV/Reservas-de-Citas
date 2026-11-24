import api from "./axios";
export const fetchServices = () => api.get("/services");
export const createService = (payload) => api.post("/services", payload);
export const updateService = (id, payload) => api.put(`/services/${id}`, payload);
export const deleteService = (id) => api.delete(`/services/${id}`);
export const deactivateService = (id) => api.patch(`/services/${id}/deactivate`);
