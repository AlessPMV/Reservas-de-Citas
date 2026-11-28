import { useEffect, useState } from "react";
import dayjs from "../utils/dayjs";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { Briefcase, Calendar, Search } from "lucide-react";
import { confirmDialog } from "../utils/alerts";
import { fetchAppointments, changeAppointmentStatus, cancelAppointment } from "../api/appointments";
import { fetchClients } from "../api/clients";
import { fetchEmployees } from "../api/employees";
import { fetchServices } from "../api/services";
import { STATUS_LABELS } from "../utils/constants";
import { useAuth } from "../context/AuthContext";
import AppointmentForm from "../components/AppointmentForm";

const statusBadge = (s) => <span className={`badge status-${s || "programada"}`}>{STATUS_LABELS[s] || s}</span>;

const EMPTY_FILTERS = { clientId: "", employeeId: "", serviceId: "", status: "", startDate: "", endDate: "", search: "" };
const pickList = (res) => {
  const raw = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(raw) ? raw : [];
};

export default function Appointments() {
  const { user } = useAuth();
  const isStaff = ["admin", "recepcionista", "profesional"].includes(user?.role);
  const [items, setItems] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [services, setServices] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async (next = applied) => {
    if (next.startDate && next.endDate && next.startDate > next.endDate) {
      toast.error("La fecha de inicio no puede ser posterior a la fecha de fin");
      return;
    }
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(next).filter(([, v]) => v));
      const res = await fetchAppointments(params);
      setItems(pickList(res));
    } catch (e) {
      toast.error(e?.response?.data?.message || "Error cargando citas");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const p = [fetchServices()];
        if (isStaff) { p.push(fetchClients(), fetchEmployees()); }
        else { p.push(Promise.resolve({ data: { data: [] } }), Promise.resolve({ data: { data: [] } })); }
        const [s, c, e] = await Promise.all(p);
        setServices(pickList(s));
        setClients(pickList(c));
        setEmployees(pickList(e));
      } catch {}
    })();
  }, [isStaff]);

  useEffect(() => { load(EMPTY_FILTERS); }, []); // eslint-disable-line

  const onFilter = () => { setApplied(filters); load(filters); };
  const onClear = () => { setFilters(EMPTY_FILTERS); setApplied(EMPTY_FILTERS); load(EMPTY_FILTERS); };

  const doStatus = async (id, status, label) => {
    const ok = await confirmDialog({
      title: "Cambiar estado de la cita",
      text: `¿Deseas marcar la cita como "${label || STATUS_LABELS[status] || status}"?`,
      confirmText: "Confirmar cambio",
    });
    if (!ok) return;
    try { await changeAppointmentStatus(id, status); toast.success("Estado actualizado"); load(); }
    catch (e) { toast.error(e?.response?.data?.message || "Error"); }
  };
  const doCancel = async (id) => {
    const r = await Swal.fire({ title: "Cancelar cita", input: "text", inputLabel: "Motivo (opcional)", showCancelButton: true, confirmButtonText: "Cancelar cita", confirmButtonColor: "#dc2626" });
    if (!r.isConfirmed) return;
    try { await cancelAppointment(id, { reason: r.value }); toast.success("Cita cancelada"); load(); }
    catch (e) { toast.error(e?.response?.data?.message || "Error"); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title inline-flex items-center gap-2"><Briefcase size={22} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Citas</h1>
          <p className="page-subtitle">Consulta, filtra y gestiona el historial de citas.</p>
        </div>
        <button className="btn" onClick={() => { setEditing(null); setFormOpen(true); }}><Calendar size={16} strokeWidth={2} aria-hidden="true" />Nueva cita</button>
      </div>

      <div className="card mb-16">
        <div className="card-header"><h3 className="card-title inline-flex items-center gap-2"><Search size={16} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Filtros de búsqueda</h3></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" style={{ marginBottom: 16 }}>
          <div className="field md:col-span-3">
            <label className="inline-flex items-center gap-1.5"><Search size={14} strokeWidth={2} aria-hidden="true" />Búsqueda rápida</label>
            <input value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} placeholder="Buscar por notas de cita, nombre de cliente o profesional..." />
          </div>
          <div className="field"><label>Cliente</label><select disabled={!isStaff} value={filters.clientId} onChange={e => setFilters({ ...filters, clientId: e.target.value })}><option value="">Todos</option>{clients.map(c => <option key={c._id} value={c._id}>{c.fullName}</option>)}</select></div>
          <div className="field"><label>Empleado</label><select disabled={!isStaff} value={filters.employeeId} onChange={e => setFilters({ ...filters, employeeId: e.target.value })}><option value="">Todos</option>{employees.map(e => <option key={e._id} value={e._id}>{e.fullName}</option>)}</select></div>
          <div className="field"><label>Servicio</label><select value={filters.serviceId} onChange={e => setFilters({ ...filters, serviceId: e.target.value })}><option value="">Todos</option>{services.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select></div>
          <div className="field"><label>Estado</label><select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">Todos</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="field"><label>Desde</label><input type="date" value={filters.startDate} onChange={e => setFilters({ ...filters, startDate: e.target.value })} /></div>
          <div className="field"><label>Hasta</label><input type="date" value={filters.endDate} onChange={e => setFilters({ ...filters, endDate: e.target.value })} /></div>
        </div>
        <div className="actions"><button className="btn sm" onClick={onFilter}><Search size={14} strokeWidth={2} aria-hidden="true" />Filtrar</button><button className="btn sm secondary" onClick={onClear}>Limpiar</button></div>
      </div>

      <div className="card">
        <div className="table-wrap overflow-x-auto"><table className="min-w-[680px]"><thead><tr><th>Fecha</th><th>Cliente</th><th>Profesional</th><th>Servicio</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
          {loading && <tr><td colSpan="6" className="table-empty">Cargando citas...</td></tr>}
          {!loading && items.length === 0 && <tr><td colSpan="6" className="table-empty">No se encontraron citas con los criterios seleccionados.</td></tr>}
          {!loading && items.map(a => <tr key={a._id} style={a.isOverdue ? { background: "#fffaf5" } : {}}>
            <td>{dayjs(a.startTime).format("YYYY-MM-DD HH:mm")}{a.isOverdue && <div><span className="badge status-no_asistio" style={{ marginTop: 4 }}>Vencida</span></div>}</td>
            <td>{a.clientId?.fullName || "-"}</td>
            <td>{a.employeeId?.fullName || "-"}</td>
            <td>{a.serviceId?.name || "-"}</td>
            <td>{statusBadge(a.status)}</td>
            <td className="actions">
              {isStaff && ["programada", "confirmada"].includes(a.status) && <button className="btn sm secondary" onClick={() => doStatus(a._id, "confirmada", "Confirmada")}>Confirmar</button>}
              {isStaff && ["programada", "confirmada"].includes(a.status) && <button className="btn sm secondary" onClick={() => doStatus(a._id, "completada", "Completada")}>Completar</button>}
              {isStaff && a.isOverdue && <button className="btn sm warn" onClick={() => doStatus(a._id, "no_asistio", "No asistió")}>No asistió</button>}
              {["programada", "confirmada"].includes(a.status) && <button className="btn sm secondary" onClick={() => { setEditing(a); setFormOpen(true); }}>Reprogramar</button>}
              {["programada", "confirmada"].includes(a.status) && <button className="btn sm danger" onClick={() => doCancel(a._id)}>Cancelar</button>}
            </td></tr>)}
        </tbody></table></div>
      </div>
      <AppointmentForm open={formOpen} onClose={() => { setFormOpen(false); setEditing(null); }} onSaved={() => { setFormOpen(false); setEditing(null); load(); }} initial={editing} />
    </div>
  );
}
