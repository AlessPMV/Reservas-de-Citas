import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NAV = [
  { to: "/", label: "Dashboard", roles: ["admin","recepcionista","profesional"], end: true },
  { to: "/calendar", label: "Calendario", roles: ["admin","recepcionista","profesional","cliente"] },
  { to: "/appointments", label: "Citas", roles: ["admin","recepcionista","profesional","cliente"] },
  { to: "/clients", label: "Clientes", roles: ["admin","recepcionista"] },
  { to: "/employees", label: "Empleados", roles: ["admin","recepcionista"] },
  { to: "/services", label: "Servicios", roles: ["admin","recepcionista","profesional","cliente"] },
  { to: "/users", label: "Usuarios", roles: ["admin"] },
];

const roleLabel = { admin: "Administrador", recepcionista: "Recepcionista", profesional: "Profesional", cliente: "Cliente" };

export default function Navbar() {
  const { user, tenant, logout, isAuthenticated } = useAuth();
  const nav = useNavigate();
  if (!isAuthenticated) return null;
  const items = NAV.filter((i) => i.roles.includes(user?.role));
  return (
    <nav className="nav">
      <div className="nav-inner">
        <div className="nav-brand">
          <span className="nav-brand-icon"></span>
          <span className="nav-brand-name">{tenant?.name}</span>
        </div>
        <div className="nav-links">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
              {i.label}
            </NavLink>
          ))}
        </div>
        <div className="nav-right">
          <span className="nav-user">{user?.fullName}</span>
          <span className="badge role-badge">{roleLabel[user?.role] || user?.role}</span>
          <button className="nav-logout" onClick={() => { logout(); nav("/login"); }}>Cerrar sesión</button>
        </div>
      </div>
    </nav>
  );
}
