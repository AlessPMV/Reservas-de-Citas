import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { LayoutDashboard } from "lucide-react";
import { fetchDashboardMetrics } from "../api/dashboard";
import { STATUS_LABELS } from "../utils/constants";

const PERIODS = [
  { value: "today", label: "Hoy" },
  { value: "week", label: "Última semana" },
  { value: "month", label: "Mes actual" },
  { value: "all", label: "Todo" },
];

export default function Dashboard() {
  const [period, setPeriod] = useState("month");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchDashboardMetrics(period);
      setData(res.data.data);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Error cargando métricas");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [period]); // eslint-disable-line

  const status = data?.byStatus || {};
  const total = data?.total ?? 0;
  const isEmpty = !loading && data && total === 0 && !(data?.topServices?.length) && !(data?.frequentClients?.length);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title inline-flex items-center gap-2"><LayoutDashboard size={22} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Panel de control</h1>
          <p className="page-subtitle">Resumen operativo de tu organización.</p>
        </div>
        <div className="field" style={{ minWidth: 180, margin: 0 }}>
          <label style={{ marginBottom: 6 }}>Periodo</label>
          <select value={period} onChange={e => setPeriod(e.target.value)}>
            {PERIODS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
      </div>

      {loading && <div className="card"><p className="muted">Cargando métricas...</p></div>}

      {!loading && isEmpty && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 8 }}>Aún no hay datos para mostrar</h3>
          <p className="muted" style={{ margin: 0 }}>Tu organización todavía no registra citas en este periodo. Comienza creando servicios, empleados y tus primeras citas para ver indicadores, servicios más solicitados y clientes frecuentes.</p>
        </div>
      )}

      {!loading && data && !isEmpty && <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="kpi"><div className="kpi-label">Total citas</div><div className="kpi-value primary">{total}</div></div>
          <div className="kpi"><div className="kpi-label">{STATUS_LABELS.programada}</div><div className="kpi-value">{status.programada || 0}</div></div>
          <div className="kpi"><div className="kpi-label">{STATUS_LABELS.confirmada}</div><div className="kpi-value" style={{ color: "#16a34a" }}>{status.confirmada || 0}</div></div>
          <div className="kpi"><div className="kpi-label">{STATUS_LABELS.completada}</div><div className="kpi-value" style={{ color: "#475569" }}>{status.completada || 0}</div></div>
          <div className="kpi"><div className="kpi-label">{STATUS_LABELS.cancelada}</div><div className="kpi-value danger">{status.cancelada || 0}</div></div>
          <div className="kpi"><div className="kpi-label">{STATUS_LABELS.no_asistio}</div><div className="kpi-value" style={{ color: "#d97706" }}>{status.no_asistio || 0}</div></div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card">
            <div className="card-header"><h3 className="card-title">Servicios más solicitados</h3></div>
            <div className="table-wrap overflow-x-auto"><table className="min-w-[420px]"><thead><tr><th>Servicio</th><th style={{ width: 120 }}>Cantidad</th></tr></thead><tbody>
              {(data.topServices?.length ? data.topServices : []).length === 0 && <tr><td colSpan="2" className="table-empty">Sin datos</td></tr>}
              {(data.topServices || []).map((s, i) => {
                const max = Math.max(...(data.topServices || []).map(x => x.count || 0), 1);
                const pct = Math.round(((s.count || 0) / max) * 100);
                return <tr key={i}><td><div style={{ fontWeight: 500 }}>{s.name || "Sin datos"}</div><div style={{ marginTop: 6, background: "#e2e8f0", borderRadius: 999, height: 6, overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", background: "var(--primary)" }} /></div></td><td><span className="badge badge-primary">{s.count || 0}</span></td></tr>;
              })}
            </tbody></table></div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title">Clientes frecuentes</h3></div>
            <div className="table-wrap overflow-x-auto"><table className="min-w-[420px]"><thead><tr><th>Cliente</th><th style={{ width: 120 }}>Citas</th></tr></thead><tbody>
              {(data.frequentClients?.length ? data.frequentClients : []).length === 0 && <tr><td colSpan="2" className="table-empty">Sin datos</td></tr>}
              {(data.frequentClients || []).map((c, i) => (
                <tr key={i}><td>{c.name || "Sin datos"}</td><td><span className="badge badge-gray">{c.count || 0}</span></td></tr>
              ))}
            </tbody></table></div>
          </div>
        </div>
      </>}
    </div>
  );
}
