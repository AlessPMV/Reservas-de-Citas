import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Briefcase, Calendar, LayoutDashboard, LogOut, Menu, Stethoscope, Users, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV = [
  { to: "/", label: "Dashboard", roles: ["admin","recepcionista","profesional"], end: true, icon: LayoutDashboard },
  { to: "/calendar", label: "Calendario", roles: ["admin","recepcionista","profesional","cliente"], icon: Calendar },
  { to: "/appointments", label: "Citas", roles: ["admin","recepcionista","profesional","cliente"], icon: Briefcase },
  { to: "/clients", label: "Clientes", roles: ["admin","recepcionista"], icon: Users },
  { to: "/employees", label: "Empleados", roles: ["admin","recepcionista"], icon: Users },
  { to: "/services", label: "Servicios", roles: ["admin","recepcionista","profesional","cliente"], icon: Stethoscope },
  { to: "/users", label: "Usuarios", roles: ["admin"], icon: Users },
];

const roleLabel = { admin: "Administrador", recepcionista: "Recepcionista", profesional: "Profesional", cliente: "Cliente" };

export default function Navbar() {
  const { user, tenant, logout, isAuthenticated } = useAuth();
  const nav = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  if (!isAuthenticated) return null;
  const items = NAV.filter((i) => i.roles.includes(user?.role));
  const closeMenu = () => setMenuOpen(false);
  return (
    <nav className="nav">
      <div className="nav-inner w-full max-w-[1280px] mx-auto px-4 lg:px-6 flex items-center justify-between gap-2">
        <div className="nav-brand">
          <span className="nav-brand-icon"></span>
          <span className="nav-brand-name">{tenant?.name}</span>
        </div>
        <button
          type="button"
          className="nav-mobile-toggle ml-auto inline-flex items-center justify-center rounded-lg border border-white/40 p-2 text-white lg:hidden"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} strokeWidth={2} aria-hidden="true" /> : <Menu size={20} strokeWidth={2} aria-hidden="true" />}
        </button>
        <div className="nav-links hidden lg:flex">
          {items.map((i) => {
            const Icon = i.icon;
            return (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `nav-link inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-sm${isActive ? " active" : ""}`}>
                <Icon size={16} strokeWidth={2} aria-hidden="true" />
                {i.label}
              </NavLink>
            );
          })}
        </div>
        <div className="nav-right">
          <span className="nav-user shrink-0">{user?.fullName}</span>
          <span className="badge role-badge hidden 2xl:inline-flex">{roleLabel[user?.role] || user?.role}</span>
          <button className="nav-logout mr-1 inline-flex shrink-0 items-center gap-1.5" onClick={() => { logout(); nav("/login"); }}><LogOut size={15} strokeWidth={2} aria-hidden="true" />Cerrar sesión</button>
        </div>
      </div>
      {menuOpen && (
        <div id="mobile-nav" className="nav-mobile-panel absolute left-0 right-0 top-full z-50 flex-col border-t border-white/20 bg-[#0066CC] px-4 pb-4 pt-2 text-white shadow-lg">
          <div className="flex flex-col gap-1">
            {items.map((i) => {
              const Icon = i.icon;
              return (
                <NavLink key={i.to} to={i.to} end={i.end} onClick={closeMenu} className={({ isActive }) => `nav-link inline-flex w-full items-center gap-2${isActive ? " active" : ""}`}>
                  <Icon size={16} strokeWidth={2} aria-hidden="true" />
                  {i.label}
                </NavLink>
              );
            })}
          </div>
          <div className="mt-3 flex flex-col gap-2 border-t border-white/20 pt-3">
            <span className="nav-user shrink-0">{user?.fullName}</span>
            <span className="badge role-badge self-start">{roleLabel[user?.role] || user?.role}</span>
            <button className="nav-logout mr-1 inline-flex w-full shrink-0 items-center justify-start gap-1.5" onClick={() => { closeMenu(); logout(); nav("/login"); }}><LogOut size={15} strokeWidth={2} aria-hidden="true" />Cerrar sesión</button>
          </div>
        </div>
      )}
    </nav>
  );
}
