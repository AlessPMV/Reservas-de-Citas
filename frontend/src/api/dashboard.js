import api from "./axios";
export const fetchDashboardMetrics = (period="month") => api.get("/dashboard/metrics", { params: { period } });
