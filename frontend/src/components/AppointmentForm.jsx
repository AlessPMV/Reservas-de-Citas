import { useEffect, useState } from "react";
import dayjs from "../utils/dayjs";
import { toast } from "react-toastify";
import { Calendar } from "lucide-react";
import { fetchAvailability, createAppointment, rescheduleAppointment } from "../api/appointments";
import { fetchServices } from "../api/services";
import { fetchEmployees } from "../api/employees";
import { fetchClients } from "../api/clients";
import { useAuth } from "../context/AuthContext";
import Modal from "./Modal";

const buildForm = (source) => ({
  serviceId: source?.serviceId?._id || source?.serviceId || "",
  employeeId: source?.employeeId?._id || source?.employeeId || "",
  date: source?.date || (source?.startTime ? dayjs(source.startTime).format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD")),
  startTime: source?.startTime ? dayjs(source.startTime).format("HH:mm") : "",
  clientId: source?.clientId?._id || source?.clientId || "",
  notes: source?.notes || "",
  newClient: { fullName: "", email: "", phone: "" },
  useNewClient: false,
});

export default function AppointmentForm({ open, onClose, onSaved, initial }) {
  const { user } = useAuth();
  const isClient = user?.role === "cliente";
  const [services, setServices] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [clients, setClients] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [form, setForm] = useState(() => buildForm(initial));
  const [formSource, setFormSource] = useState(initial);
  const [saving, setSaving] = useState(false);

  useEffect(()=>{ if(!open) return;
    (async()=>{ try {
      const [s,e] = await Promise.all([fetchServices(), fetchEmployees()]);
      setServices((s.data.data||[]).filter(x=>x.isActive!==false));
      setEmployees((e.data.data||[]).filter(x=>x.isActive!==false));
      if (!isClient) { const c = await fetchClients(); setClients((c.data.data||[]).filter(x=>x.isActive!==false)); }
    } catch{ toast.error("Error cargando datos"); }})();
  },[open,isClient]);

  const loadAvailability = async () => {
    if (!form.serviceId || !form.employeeId || !form.date) return;
    setLoadingAvail(true);
    try { const {data}=await fetchAvailability({ serviceId:form.serviceId, employeeId:form.employeeId, date:form.date }); setAvailability(data.data); }
    catch(err){ toast.error(err?.response?.data?.message||"Error consultando disponibilidad"); }
    finally { setLoadingAvail(false); }
  };
  useEffect(()=>{ if(open) loadAvailability(); },[form.serviceId,form.employeeId,form.date,open]); // eslint-disable-line

  if (open && initial !== formSource) {
    setFormSource(initial);
    setForm(buildForm(initial));
    setAvailability(null);
  }

  const updateField = (key, value) => {
    setForm((current) => {
      const next = { ...current, [key]: value };
      return ["serviceId", "employeeId", "date"].includes(key) ? { ...next, startTime: "" } : next;
    });
    if (["serviceId", "employeeId", "date"].includes(key)) setAvailability(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.serviceId || !form.employeeId || !form.date || !form.startTime) return toast.error("Completa servicio, empleado, fecha y hora");
    if (!dayjs(form.date, "YYYY-MM-DD", true).isValid()) return toast.error("Fecha inválida (YYYY-MM-DD)");
    if (!dayjs(form.startTime, "HH:mm", true).isValid()) return toast.error("Hora inválida (HH:mm)");
    if (!isClient && !form.clientId && !form.useNewClient) return toast.error("Selecciona o registra un cliente");
    setSaving(true);
    try {
      const payload = { serviceId:form.serviceId, employeeId:form.employeeId, date:form.date, startTime:form.startTime, notes:form.notes };
      if (isClient) payload.clientId = user.linkedClientId;
      else if (form.useNewClient) payload.newClient = form.newClient;
      else payload.clientId = form.clientId;

      if (initial?._id) await rescheduleAppointment(initial._id, { date:form.date, startTime:form.startTime, employeeId:form.employeeId });
      else await createAppointment(payload);
      toast.success(initial?"Cita reprogramada":"Cita creada");
      onSaved();
    } catch(err){
      const msg = err?.response?.data?.message || "Error guardando cita";
      toast.error(msg);
      if (err?.response?.status===409 && err?.response?.data?.details?.suggestions) setAvailability(a=>({ ...(a||{}), suggestions: err.response.data.details.suggestions, availableSlots: err.response.data.details.availableSlots || a?.availableSlots || [] }));
    } finally { setSaving(false); }
  };

  const slots = availability?.availableSlots || [];
  const suggestions = availability?.suggestions;
  const selectedEmployee = employees.find((emp) => String(emp._id) === String(form.employeeId));
  const assignedServiceIds = (selectedEmployee?.serviceIds || []).map((id) => String(id._id || id));


  return (
    <Modal title={<span className="inline-flex items-center gap-2"><Calendar size={18} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />{initial?"Reprogramar cita":"Nueva cita"}</span>} open={open} onClose={onClose} width={760}>
      <form className="form" onSubmit={submit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="field"><label>Servicio</label><select value={form.serviceId} onChange={e=>updateField("serviceId",e.target.value)}><option value="">Selecciona un servicio</option>{services.map(s=><option key={s._id} value={s._id}>{s.name} ({s.durationMinutes} min){assignedServiceIds.length > 0 && !assignedServiceIds.includes(String(s._id)) ? " (No asignado a este profesional)" : ""}</option>)}</select></div>
          <div className="field"><label>Profesional</label><select value={form.employeeId} onChange={e=>updateField("employeeId",e.target.value)}><option value="">Selecciona un profesional</option>{employees.map(emp=><option key={emp._id} value={emp._id}>{emp.fullName}</option>)}</select></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="field"><label>Fecha</label><input type="date" value={form.date} onChange={e=>updateField("date",e.target.value)} /></div>
          <div className="field"><label>Hora disponible</label><select value={form.startTime} onChange={e=>setForm({...form,startTime:e.target.value})}><option value="">{loadingAvail?"Cargando horarios...":"Selecciona una hora"}</option>{slots.map(s=>{ const hhmm=dayjs(s.start).format("HH:mm"); return <option key={s.start} value={hhmm}>{hhmm}</option>; })}</select></div>
        </div>
        {!isClient && !initial && <div className="field"><label>Cliente</label>
          <div className="actions mb-16" style={{marginBottom:10}}><button type="button" className={`btn sm ${!form.useNewClient?"":"secondary"}`} onClick={()=>setForm({...form,useNewClient:false})}>Cliente existente</button><button type="button" className={`btn sm ${form.useNewClient?"":"secondary"}`} onClick={()=>setForm({...form,useNewClient:true})}>Cliente rápido</button></div>
          {!form.useNewClient ? <select value={form.clientId} onChange={e=>setForm({...form,clientId:e.target.value})}><option value="">Selecciona un cliente</option>{clients.map(c=><option key={c._id} value={c._id}>{c.fullName} - {c.email}</option>)}</select>
          : <div className="grid grid-cols-1 md:grid-cols-3 gap-4"><input placeholder="Nombre" value={form.newClient.fullName} onChange={e=>setForm({...form,newClient:{...form.newClient,fullName:e.target.value}})} /><input placeholder="Email" value={form.newClient.email} onChange={e=>setForm({...form,newClient:{...form.newClient,email:e.target.value}})} /><input placeholder="Teléfono" value={form.newClient.phone} onChange={e=>setForm({...form,newClient:{...form.newClient,phone:e.target.value}})} /></div>}
        </div>}
        <div className="field"><label>Notas</label><input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Observaciones opcionales" /></div>
        {availability?.message && <div className="error-text" style={{background:"var(--warn-soft)",padding:"10px 12px",borderRadius:8}}>{availability.message}</div>}
        {suggestions && (suggestions.nearbySlots?.length>0 || suggestions.otherDays?.length>0 || suggestions.otherEmployees?.length>0) && <div style={{fontSize:13,background:"#f8fafc",padding:12,borderRadius:10,border:"1px solid var(--border)"}}>
          {suggestions.nearbySlots?.length>0 && <div><strong>Horas cercanas:</strong> {suggestions.nearbySlots.map(s=>`${s.date} ${s.label}`).join(", ")}</div>}
          {suggestions.otherDays?.length>0 && <div><strong>Días sugeridos:</strong> {suggestions.otherDays.map(d=>`${d.date} ${d.firstSlot}`).join(", ")}</div>}
          {suggestions.otherEmployees?.length>0 && <div style={{marginTop:6}}><strong>Otros profesionales:</strong> {suggestions.otherEmployees.map(o=>`${o.fullName} (${o.firstSlot})`).join(", ")}</div>}
        </div>}
        <div className="actions"><button className="btn" disabled={saving}><Calendar size={16} strokeWidth={2} aria-hidden="true" />{saving?"Guardando...":(initial?"Reprogramar cita":"Crear cita")}</button><button type="button" className="btn secondary" onClick={onClose}>Cancelar</button></div>
      </form>
    </Modal>
  );
}
