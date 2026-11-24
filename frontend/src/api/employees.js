import api from "./axios";
export const fetchEmployees = () => api.get("/employees");
export const createEmployee = (payload) => api.post("/employees", payload);
export const updateEmployee = (id, payload) => api.put(`/employees/${id}`, payload);
export const deleteEmployee = (id) => api.delete(`/employees/${id}`);
export const deactivateEmployee = (id) => api.patch(`/employees/${id}/deactivate`);
export const getSchedules = (id) => api.get(`/schedules/${id}`);
export const putSchedules = (id, schedules) => api.put(`/schedules/${id}`, { schedules });
