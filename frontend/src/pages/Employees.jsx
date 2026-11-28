import { useEffect, useState } from "react";
import dayjs from "../utils/dayjs";
import { toast } from "react-toastify";
import { Users } from "lucide-react";
import { fetchEmployees, createEmployee, updateEmployee, deleteEmployee, deactivateEmployee, getSchedules } from "../api/employees";
import { fetchServices } from "../api/services";
import { confirmAction } from "../utils/alerts";
import { useAuth } from "../context/AuthContext";

const DAYS = ["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"];
const emptySchedule = () => DAYS.map((_,i)=>({ dayOfWeek:i, startTime:"09:00", endTime:"18:00", breakStart:"13:00", breakEnd:"14:00", isWorkingDay: i!==0 }));
const parseShiftTime = (value) => {
  const parsed = dayjs(value, "HH:mm", true);
  return parsed.isValid() ? parsed : null;
};

export default function Employees() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";

  const [items, setItems] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState({ fullName:"", specialty:"", email:"", phone:"", serviceIds:[], schedules: emptySchedule() });
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});

  const load = async () => {
    try { const [e,s] = await Promise.all([fetchEmployees(), fetchServices()]); setItems(e.data.data||[]); setServices(s.data.data||[]); }
    catch(e){ toast.error(e?.response?.data?.message||"Error cargando empleados"); }
  };
  useEffect(()=>{ load(); },[]); // eslint-disable-line

  const validate = (v=form) => {
    const e={}; if(!v.fullName) e.fullName="Obligatorio"; if(!v.specialty) e.specialty="Obligatorio";
    if(!editing && (!v.schedules || v.schedules.length===0)) e.schedules="Debes definir al menos un horario de disponibilidad";
    (v.schedules||[]).forEach(s=>{ if(s.isWorkingDay){
      const start=parseShiftTime(s.startTime), end=parseShiftTime(s.endTime);
      if(!start||!end||!start.isBefore(end)) e.schedules="Horario inválido";
      else if(s.breakStart||s.breakEnd){
        const bStart=parseShiftTime(s.breakStart), bEnd=parseShiftTime(s.breakEnd);
        if(!bStart||!bEnd||!bStart.isBefore(bEnd)||start.isAfter(bStart)||bEnd.isAfter(end)) e.schedules="Descanso fuera de jornada";
      }
    }});
    setErrors(e); return Object.keys(e).length===0;
  };
  const onChange = (k,v)=>{ const n={...form,[k]:v}; setForm(n); validate(n); };
  const setSched = (idx, key, val)=>{ const sched=[...form.schedules]; sched[idx]={...sched[idx],[key]:val}; onChange("schedules", sched); };
  const cancelEdit = ()=>{ setEditing(null); setForm({ fullName:"", specialty:"", email:"", phone:"", serviceIds:[], schedules: emptySchedule() }); setErrors({}); };

  const submit = async (e) => {
    e.preventDefault(); if(!validate()) return;
    try {
      const payload = { ...form, serviceIds: form.serviceIds };
      if (editing) await updateEmployee(editing, payload); else await createEmployee(payload);
      toast.success(editing?"Empleado actualizado":"Empleado creado");
      setForm({ fullName:"", specialty:"", email:"", phone:"", serviceIds:[], schedules: emptySchedule() }); setEditing(null); load();
    } catch(err){ toast.error(err?.response?.data?.message||"Error guardando empleado"); }
  };

  const edit = async (emp) => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setEditing(emp._id);
    let schedules = emptySchedule();
    try { const {data}=await getSchedules(emp._id); if(data.data?.length) schedules = DAYS.map((_,i)=>{ const f=data.data.find(s=>s.dayOfWeek===i); return f?{dayOfWeek:i,startTime:f.startTime,endTime:f.endTime,breakStart:f.breakStart||"",breakEnd:f.breakEnd||"",isWorkingDay:f.isWorkingDay}: {dayOfWeek:i,startTime:"09:00",endTime:"18:00",breakStart:"13:00",breakEnd:"14:00",isWorkingDay:false}; }); } catch {}
    setForm({ fullName:emp.fullName||"", specialty:emp.specialty||"", email:emp.email||"", phone:emp.phone||"", serviceIds:(emp.serviceIds||[]).map(s=>s._id||s), schedules });
  };

  const remove = async (id) => {
    const ok = await confirmAction({ title:"Eliminar empleado", text:"Si tiene citas futuras se ofrecerá desactivación." });
    if(!ok) return;
    try { await deleteEmployee(id); toast.success("Empleado eliminado"); load(); }
    catch(err){ if(err?.response?.status===409 && err?.response?.data?.details?.canDeactivate){ const ok2=await confirmAction({title:"Tiene citas futuras", text:"No se puede eliminar. ¿Desactivar perfil?", confirmText:"Desactivar"}); if(ok2){ await deactivateEmployee(id); toast.success("Empleado desactivado"); load(); } } else toast.error(err?.response?.data?.message||"Error"); }
  };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title inline-flex items-center gap-2"><Users size={22} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Empleados y Turnos</h1><p className="page-subtitle">Gestiona profesionales, servicios asignados y jornadas laborales.</p></div></div>
      {canManage && <div className="card mb-16"><div className="card-header"><h3 className="card-title">{editing?`Editando profesional: ${form.fullName}`:"Nuevo profesional"}</h3>{editing&&<button type="button" className="btn secondary" onClick={cancelEdit}>Cancelar edición</button>}</div>
        <form className="form" onSubmit={submit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Nombre</label><input disabled={!canManage && !!editing} className={errors.fullName?"error":""} value={form.fullName} onChange={e=>onChange("fullName",e.target.value)} />{errors.fullName&&<div className="error-text">{errors.fullName}</div>}</div>
            <div className="field"><label>Especialidad</label><input disabled={!canManage && !!editing} className={errors.specialty?"error":""} value={form.specialty} onChange={e=>onChange("specialty",e.target.value)} />{errors.specialty&&<div className="error-text">{errors.specialty}</div>}</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Email</label><input disabled={!canManage && !!editing} value={form.email} onChange={e=>onChange("email",e.target.value)} /></div>
            <div className="field"><label>Teléfono</label><input disabled={!canManage && !!editing} value={form.phone} onChange={e=>onChange("phone",e.target.value)} /></div>
          </div>
          {canManage && <div className="field"><label>Servicios asignados</label>
            <div className="service-picker">
              {services.map(s=>{
                const checked = form.serviceIds.some(id=>String(id)===String(s._id));
                const toggle = (enabled)=>onChange("serviceIds", enabled
                  ? [...form.serviceIds, s._id]
                  : form.serviceIds.filter(id=>String(id)!==String(s._id)));
                return <label key={s._id} className={`service-option ${checked?"active":""}`}>
                  <input type="checkbox" checked={checked} onChange={e=>toggle(e.target.checked)} />
                  <span>{s.name}</span>
                </label>;
              })}
            </div>
          </div>}
          <div className="field"><label>Jornada laboral semanal</label>{errors.schedules&&<div className="error-text" style={{marginBottom:8}}>{errors.schedules}</div>}
            <div className="table-wrap overflow-x-auto"><table className="min-w-[680px]"><thead><tr><th>Día</th><th>Labora</th><th>Inicio</th><th>Fin</th><th>Descanso inicio</th><th>Descanso fin</th></tr></thead><tbody>
              {form.schedules.map((s,idx)=><tr key={s.dayOfWeek}><td>{DAYS[s.dayOfWeek]}</td><td><input type="checkbox" checked={s.isWorkingDay} onChange={e=>setSched(idx,"isWorkingDay",e.target.checked)} /></td>
                <td><input type="time" value={s.startTime||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"startTime",e.target.value)} /></td>
                <td><input type="time" value={s.endTime||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"endTime",e.target.value)} /></td>
                <td><input type="time" value={s.breakStart||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"breakStart",e.target.value)} /></td>
                <td><input type="time" value={s.breakEnd||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"breakEnd",e.target.value)} /></td></tr>)}
            </tbody></table></div>
          </div>
          <div className="actions"><button className="btn" type="submit">{editing?"Actualizar":"Crear empleado"}</button>{editing&&<button type="button" className="btn secondary" onClick={cancelEdit}>Cancelar</button>}</div>
        </form>
      </div>}
      <div className="card"><div className="table-wrap overflow-x-auto"><table className="min-w-[680px]"><thead><tr><th>Nombre</th><th>Especialidad</th><th>Estado</th>{canManage&&<th>Acciones</th>}</tr></thead><tbody>
        {items.length===0 && <tr><td colSpan={canManage?4:3} className="table-empty">No hay empleados registrados.</td></tr>}
        {items.map(emp=><tr key={emp._id}><td>{emp.fullName}</td><td>{emp.specialty}</td><td><span className={`badge ${emp.isActive?"badge-success":"badge-gray"}`}>{emp.isActive?"Activo":"Inactivo"}</span></td>{canManage&&<td className="actions"><button className="btn sm secondary" onClick={()=>edit(emp)}>Editar / Turnos</button>{canManage&&<button className="btn sm danger" onClick={()=>remove(emp._id)}>Eliminar</button>}</td>}</tr>)}
      </tbody></table></div></div>
    </div>
  );
}
