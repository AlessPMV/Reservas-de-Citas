import { useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import classicThemePlugin from "@fullcalendar/react/themes/classic";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import esLocale from "@fullcalendar/core/locales/es";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import dayjs from "../utils/dayjs";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { Calendar as CalendarIcon } from "lucide-react";
import { confirmDialog } from "../utils/alerts";
import { fetchAppointments, changeAppointmentStatus, cancelAppointment } from "../api/appointments";
import { STATUS_COLORS, STATUS_LABELS } from "../utils/constants";
import { useAuth } from "../context/AuthContext";
import AppointmentForm from "../components/AppointmentForm";

const EVENT_COLORS = {
  vencida: { bg: '#FEF2F2', border: '3px solid #DC2626', text: '#991B1B' },
  programada: { bg: '#EFF6FF', border: '3px solid #2563EB', text: '#1E40AF' },
  confirmada: { bg: '#ECFDF5', border: '3px solid #16A34A', text: '#166534' },
  completada: { bg: '#F1F5F9', border: '3px solid #475569', text: '#334155' },
  cancelada: { bg: '#FEF2F2', border: '3px solid #DC2626', text: '#991B1B' },
  no_asistio: { bg: '#FFFBEB', border: '3px solid #D97706', text: '#92400E' },
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export default function CalendarPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [range, setRange] = useState({ start: dayjs().startOf("month").format("YYYY-MM-DD"), end: dayjs().endOf("month").format("YYYY-MM-DD") });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async (r = range) => {
    setLoading(true); setError(null);
    try {
      const res = await fetchAppointments({ startDate: r.start, endDate: r.end });
      const raw = res?.data?.data ?? res?.data ?? [];
      const list = Array.isArray(raw) ? raw : [];
      const mapped = list.map((a) => {
        const start = dayjs(a?.startTime);
        const end = dayjs(a?.endTime);
        if (!start.isValid() || !end.isValid()) return null;
        return {
          id: a?._id,
          title: a?.serviceId?.name || "Servicio",
          start: start.toISOString(),
          end: end.toISOString(),
          backgroundColor: "transparent",
          borderColor: "transparent",
          classNames: a?.isOverdue ? ["overdue"] : [],
          extendedProps: a || {},
        };
      }).filter(Boolean);
      setEvents(mapped);
    } catch (e) {
      setError(e?.response?.data?.message || "Error cargando agenda");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const onDatesSet = (arg) => {
    const r = { start: dayjs(arg.start).format("YYYY-MM-DD"), end: dayjs(arg.end).format("YYYY-MM-DD") };
    setRange(r); load(r);
  };

  const refresh = () => { setFormOpen(false); setEditing(null); load(); };

  const renderEvent = (eventInfo) => {
    const props = eventInfo.event.extendedProps || {};
    const colors = props.isOverdue
      ? EVENT_COLORS.vencida
      : EVENT_COLORS[props.status] || EVENT_COLORS.programada;
    const horaInicio = dayjs(eventInfo.event.start).format("HH:mm");
    return (
      <div
        style={{ display: 'flex', alignItems: 'center', gap: '5px', width: '100%', height: '100%', padding: '2px 6px', borderRadius: '4px', backgroundColor: colors.bg, borderLeft: colors.border, color: colors.text, fontSize: '0.74rem', lineHeight: '1.1', overflow: 'hidden', boxSizing: 'border-box' }}
      >
        <strong style={{ flexShrink: 0 }}>{horaInicio}</strong>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }} title={eventInfo.event.title}>{eventInfo.event.title}</span>
      </div>
    );
  };

  const onEventClick = async (info) => {
    const a = info?.event?.extendedProps || {};
    const overdue = a.isOverdue ? "<br><span class='badge status-no_asistio' style='margin-top:8px;display:inline-block'>Cita vencida sin actualizar</span>" : "";
    const startTxt = dayjs(a.startTime).isValid() ? dayjs(a.startTime).format("YYYY-MM-DD HH:mm") : "-";
    const endTxt = dayjs(a.endTime).isValid() ? dayjs(a.endTime).format("HH:mm") : "-";
    const clientTxt = escapeHtml(a?.clientId?.fullName) || "-";
    const serviceTxt = escapeHtml(a?.serviceId?.name) || "-";
    const employeeTxt = escapeHtml(a?.employeeId?.fullName) || "-";
    const statusTxt = escapeHtml(STATUS_LABELS[a?.status] || a?.status) || "-";
    const priceTxt = escapeHtml(a?.priceSnapshot ?? "-") || "-";
    const notesTxt = a?.notes ? `<p><b>Notas:</b> ${escapeHtml(a.notes)}</p>` : "";
    const html = `<div style="text-align:left;font-size:14px;line-height:1.7">
      <p><b>Cliente:</b> ${clientTxt}</p>
      <p><b>Servicio:</b> ${serviceTxt}</p>
      <p><b>Profesional:</b> ${employeeTxt}</p>
      <p><b>Fecha:</b> ${escapeHtml(startTxt)} - ${escapeHtml(endTxt)}</p>
      <p><b>Estado:</b> ${statusTxt}</p>
      <p><b>Precio:</b> S/ ${priceTxt}</p>${notesTxt}${overdue}</div>`;
    const isStaff = ["admin","recepcionista","profesional"].includes(user?.role);
    const res = await Swal.fire({ title:"Detalle de cita", html, showDenyButton:isStaff && ["programada","confirmada"].includes(a.status), denyButtonText:"Completar", showCancelButton:true, cancelButtonText:"Cerrar",
      showConfirmButton:true, confirmButtonText: isStaff?"Acciones":"Cancelar/Reprogramar", confirmButtonColor:"#4f46e5" });
    if (res.isDenied) {
      const ok = await confirmDialog({ title: "Completar cita", text: "¿Deseas marcar la cita como completada?", confirmText: "Completar" });
      if (!ok) return;
      try { await changeAppointmentStatus(a._id, "completada"); toast.success("Cita completada"); load(); } catch(e){ toast.error(e?.response?.data?.message||"Error"); }
      return;
    }
    if (res.isConfirmed) {
      const options = isStaff ? { confirmada:"Confirmar asistencia", no_asistio:"Marcar no asistió", reprogramar:"Reprogramar", cancelar:"Cancelar" } : { reprogramar:"Reprogramar", cancelar:"Cancelar" };
      const action = await Swal.fire({ title:"Acción", input:"select", inputOptions: options, showCancelButton:true, confirmButtonColor:"#4f46e5" });
      if (!action.isConfirmed) return;
      if (action.value==="reprogramar") { setEditing(a); setFormOpen(true); return; }
      if (action.value==="cancelar") {
        const reason = await Swal.fire({ title:"Motivo de cancelación", input:"text", showCancelButton:true, confirmButtonColor:"#dc2626" });
        if (reason.isConfirmed) { try { await cancelAppointment(a._id, { reason: reason.value }); toast.success("Cita cancelada"); load(); } catch(e){ toast.error(e?.response?.data?.message||"Error"); } }
        return;
      }
      const ok = await confirmDialog({
        title: "Cambiar estado de la cita",
        text: `¿Deseas marcar la cita como "${STATUS_LABELS[action.value] || action.value}"?`,
        confirmText: "Confirmar cambio",
      });
      if (!ok) return;
      try { await changeAppointmentStatus(a._id, action.value); toast.success("Estado actualizado"); load(); } catch(e){ toast.error(e?.response?.data?.message||"Error"); }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title inline-flex items-center gap-2"><CalendarIcon size={22} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Calendario</h1>
          <p className="page-subtitle">Visualiza y gestiona citas por día, semana o mes.</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={()=>{setEditing(null); setFormOpen(true);}}><CalendarIcon size={16} strokeWidth={2} aria-hidden="true" />Nueva cita</button>
          {error && <button className="btn warn" onClick={()=>load()}>Reintentar</button>}
        </div>
      </div>
      <div className="card" style={{ maxWidth: '100%' }}>
        <div className="calendar-legend">
          {Object.entries(STATUS_LABELS).map(([k,label]) => (
            <div key={k} className="legend-item"><span className="legend-dot" style={{background: STATUS_COLORS[k]}}></span>{label}</div>
          ))}
          <div className="legend-item"><span className="legend-dot" style={{background:"#dc2626"}}></span>Vencida</div>
        </div>
        {error && <div className="error-text mb-16">{error}</div>}
        {loading && <p className="muted mb-16">Cargando agenda...</p>}
        {!loading && !error && events.length === 0 && (
          <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-[#DBEAFE] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#64748B]">
            <CalendarIcon size={15} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />
            No hay citas programadas para el rango visible.
          </div>
        )}
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, classicThemePlugin]}
          initialView="timeGridWeek"
          headerToolbar={{ left:"prev,next today", center:"title", right:"dayGridMonth,timeGridWeek,timeGridDay" }}
          buttonText={{ today: 'Hoy', month: 'Mes', week: 'Semana', day: 'Día' }}
          toolbarClass="fc-custom-toolbar"
          toolbarTitleClass="fc-custom-toolbar-title"
          buttonGroupClass="fc-custom-btn-group"
          buttonClass={(info) => `fc-custom-btn${info.isSelected ? " fc-custom-btn-active" : ""}`}
          slotDuration="00:30:00"
          slotLabelInterval="01:00:00"
          expandRows={true}
          dayMaxEvents={true}
          slotEventOverlap={false}
          height="auto"
          locale={esLocale}
          nowIndicator={true}
          events={events}
          datesSet={onDatesSet}
          eventClick={onEventClick}
          eventContent={renderEvent}
          allDaySlot={false}
          slotMinTime="07:00:00"
          slotMaxTime="21:00:00"
        />
      </div>
      <AppointmentForm open={formOpen} onClose={()=>{setFormOpen(false); setEditing(null);}} onSaved={refresh} initial={editing} />
    </div>
  );
}
