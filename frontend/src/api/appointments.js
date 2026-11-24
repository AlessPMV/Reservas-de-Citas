import api from "./axios";
export const fetchAppointments = (params) => api.get("/appointments", { params });
export const fetchAvailability = (params) => api.get("/appointments/availability", { params });
export const createAppointment = (payload) => api.post("/appointments", payload);
export const rescheduleAppointment = (id, payload) => api.put(`/appointments/${id}/reschedule`, payload);
export const cancelAppointment = (id, payload) => api.patch(`/appointments/${id}/cancel`, payload);
export const changeAppointmentStatus = (id, status) => api.patch(`/appointments/${id}/status`, { status });
