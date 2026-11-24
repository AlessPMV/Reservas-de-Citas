import api from "./axios";
export const fetchClients = (params) => api.get("/clients", { params });
export const createClient = (payload) => api.post("/clients", payload);
export const updateClient = (id, payload) => api.put(`/clients/${id}`, payload);
export const deleteClient = (id) => api.delete(`/clients/${id}`);
export const deactivateClient = (id) => api.patch(`/clients/${id}/deactivate`);
