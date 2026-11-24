import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { loginRequest, registerTenantRequest, meRequest } from "../api/auth";
import { setUnauthorizedHandler } from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  });
  const [tenant, setTenant] = useState(() => {
    const raw = localStorage.getItem("tenant");
    return raw ? JSON.parse(raw) : null;
  });
  const [loading, setLoading] = useState(true);

  const persist = (t, u, ten) => {
    if (t) localStorage.setItem("token", t); else localStorage.removeItem("token");
    if (u) localStorage.setItem("user", JSON.stringify(u)); else localStorage.removeItem("user");
    if (ten) localStorage.setItem("tenant", JSON.stringify(ten)); else localStorage.removeItem("tenant");
    setToken(t); setUser(u); setTenant(ten);
  };

  const logout = (msg) => {
    persist(null, null, null);
    if (msg) toast.info(msg);
  };

  useEffect(() => {
    setUnauthorizedHandler((status, msg) => {
      if (status === 401) logout(msg || "Sesión expirada. Inicia sesión nuevamente.");
      if (status === 403) toast.error(msg || "No tienes permisos para realizar esta acción");
    });
  }, []);

  useEffect(() => {
    const boot = async () => {
      if (!token) { setLoading(false); return; }
      try {
        const { data } = await meRequest();
        setUser(data.data.user);
        setTenant(data.data.tenant);
        localStorage.setItem("user", JSON.stringify(data.data.user));
        localStorage.setItem("tenant", JSON.stringify(data.data.tenant));
      } catch (e) {
        if (e?.response?.status === 401) persist(null, null, null);
      } finally {
        setLoading(false);
      }
    };
    boot();
  }, []); // eslint-disable-line

  const login = async (payload) => {
    const { data } = await loginRequest(payload);
    const { token: t, user: u, tenant: ten } = data.data;
    persist(t, u, ten);
    return data.data;
  };

  const registerTenant = async (payload) => {
    const { data } = await registerTenantRequest(payload);
    const { token: t, user: u, tenant: ten } = data.data;
    persist(t, u, ten);
    return data.data;
  };

  const value = useMemo(() => ({ token, user, tenant, loading, isAuthenticated: !!token && !!user, login, logout, registerTenant }), [token, user, tenant, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
