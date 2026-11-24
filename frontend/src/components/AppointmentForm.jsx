import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import { fetchAvailability, createAppointment, rescheduleAppointment } from "../api/appointments";
import { fetchServices } from "../api/services";
import { fetchEmployees } from "../api/employees";
import { fetchClients } from "../api/clients";
import { useAuth } from "../context/AuthContext";
import Modal from "./Modal";

export default function AppointmentForm({ open, onClose, onSaved, initial }) {
  const { user } = useAuth();
  const isClient = user?.role === "cliente";
  const [services, setServices] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [clients, setClients] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [form, setForm] = useState({ serviceId:"", employeeId:"", date: dayjs().format("YYYY-MM-DD"), startTime:"", clientId:"", notes:"", newClient:{ fullName:"", email:"", phone:"" }, useNewClient:false });
  const [saving, setSaving] = useState(false);

  useEffect(()=>{ if(!open) return;
    (async()=>{ try {
      const [s,e] = await Promise.all([fetchServices(), fetchEmployees()]);
      setServices((s.data.data||[]).filter(x=>x.isActive!==false));
      setEmployees((e.data.data||[]).filter(x=>x.isActive!==false));
      if (!isClient) { const c = await fetchClients(); setClients((c.data.data||[]).filter(x=>x.isActive!==false)); }
    } catch(err){ toast.error("Error cargando datos"); }})();
  },[open,isClient]);

  useEffect(()=>{ if(!initial) return; setForm(f=>({ ...f, serviceId: initial.serviceId?._id||initial.serviceId||"", employeeId: initial.employeeId?._id||initial.employeeId||"", date: initial.date||dayjs(initial.startTime).format("YYYY-MM-DD"), startTime: dayjs(initial.startTime).format("HH:mm"), clientId: initial.clientId?._id||initial.clientId||"", notes: initial.notes||"", useNewClient:false })); },[initial]);

  useEffect(()=>{ setAvailability(null); setForm(f=>({...f,startTime:""})); },[form.serviceId, form.employeeId, form.date]);

  const loadAvailability = async () => {
    if (!form.serviceId || !form.employeeId || !form.date) return;
    setLoadingAvail(true);
    try { const {data}=await fetchAvailability({ serviceId:form.serviceId, employeeId:form.employeeId, date:form.date }); setAvailability(data.data); }
    catch(err){ toast.error(err?.response?.data?.message||"Error consultando disponibilidad"); }
    finally { setLoadingAvail(false); }
  };
  useEffect(()=>{ if(open) loadAvailability(); },[form.serviceId,form.employeeId,form.date,open]); // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault();
    if (!form.serviceId || !form.employeeId || !form.date || !form.startTime) return toast.error("Completa servicio, empleado, fecha y hora");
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

  return (
    <Modal title={initial?"Reprogramar cita":"Nueva cita"} open={open} onClose={onClose} width={760}>
      <form className="form" onSubmit={submit}>
        <div className="grid2">
          <div className="field"><label>Servicio</label><select value={form.serviceId} onChange={e=>setForm({...form,serviceId:e.target.value})}><option value="">Selecciona un servicio</option>{services.map(s=><option key={s._id} value={s._id}>{s.name} ({s.durationMinutes} min)</option>)}</select></div>
          <div className="field"><label>Profesional</label><select value={form.employeeId} onChange={e=>setForm({...form,employeeId:e.target.value})}><option value="">Selecciona un profesional</option>{employees.map(emp=><option key={emp._id} value={emp._id}>{emp.fullName}</option>)}</select></div>
        </div>
        <div className="grid2">
          <div className="field"><label>Fecha</label><input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} /></div>
          <div className="field"><label>Hora disponible</label><select value={form.startTime} onChange={e=>setForm({...form,startTime:e.target.value})}><option value="">{loadingAvail?"Cargando horarios...":"Selecciona una hora"}</option>{slots.map(s=>{ const hhmm=dayjs(s.start).format("HH:mm"); return <option key={s.start} value={hhmm}>{hhmm}</option>; })}</select></div>
        </div>
        {!isClient && !initial && <div className="field"><label>Cliente</label>
          <div className="actions mb-16" style={{marginBottom:10}}><button type="button" className={`btn sm ${!form.useNewClient?"":"secondary"}`} onClick={()=>setForm({...form,useNewClient:false})}>Cliente existente</button><button type="button" className={`btn sm ${form.useNewClient?"":"secondary"}`} onClick={()=>setForm({...form,useNewClient:true})}>Cliente rápido</button></div>
          {!form.useNewClient ? <select value={form.clientId} onChange={e=>setForm({...form,clientId:e.target.value})}><option value="">Selecciona un cliente</option>{clients.map(c=><option key={c._id} value={c._id}>{c.fullName} - {c.email}</option>)}</select>
          : <div className="grid3"><input placeholder="Nombre" value={form.newClient.fullName} onChange={e=>setForm({...form,newClient:{...form.newClient,fullName:e.target.value}})} /><input placeholder="Email" value={form.newClient.email} onChange={e=>setForm({...form,newClient:{...form.newClient,email:e.target.value}})} /><input placeholder="Teléfono" value={form.newClient.phone} onChange={e=>setForm({...form,newClient:{...form.newClient,phone:e.target.value}})} /></div>}
        </div>}
        <div className="field"><label>Notas</label><input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Observaciones opcionales" /></div>
        {availability?.message && <div className="error-text" style={{background:"var(--warn-soft)",padding:"10px 12px",borderRadius:8}}>{availability.message}</div>}
        {suggestions && (suggestions.otherDays?.length>0 || suggestions.otherEmployees?.length>0) && <div style={{fontSize:13,background:"#f8fafc",padding:12,borderRadius:10,border:"1px solid var(--border)"}}>
          {suggestions.otherDays?.length>0 && <div><strong>Días sugeridos:</strong> {suggestions.otherDays.map(d=>`${d.date} ${d.firstSlot}`).join(", ")}</div>}
          {suggestions.otherEmployees?.length>0 && <div style={{marginTop:6}}><strong>Otros profesionales:</strong> {suggestions.otherEmployees.map(o=>`${o.fullName} (${o.firstSlot})`).join(", ")}</div>}
        </div>}
        <div className="actions"><button className="btn" disabled={saving}>{saving?"Guardando...":(initial?"Reprogramar cita":"Crear cita")}</button><button type="button" className="btn secondary" onClick={onClose}>Cancelar</button></div>
      </form>
    </Modal>
  );
}
