import api from "./axios";
export const loginRequest = (payload) => api.post("/auth/login", payload);
export const registerTenantRequest = (payload) => api.post("/auth/register-tenant", payload);
export const meRequest = () => api.get("/auth/me");
export const listTenantsRequest = () => api.get("/auth/tenants");
