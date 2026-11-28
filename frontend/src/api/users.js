import api from "./axios";
export const fetchUsers = () => api.get("/users");
export const createUser = (payload) => api.post("/users", payload);
export const updateUserRole = (id, role) => api.patch(`/users/${id}/role`, { role });
export const updateUserStatus = (id, isActive) => api.patch(`/users/${id}/status`, { isActive });
export const deleteUser = (id) => api.delete(`/users/${id}`);
