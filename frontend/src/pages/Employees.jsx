import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { fetchEmployees, createEmployee, updateEmployee, deleteEmployee, deactivateEmployee, getSchedules, putSchedules } from "../api/employees";
import { fetchServices } from "../api/services";
import { confirmAction } from "../utils/alerts";
import { useAuth } from "../context/AuthContext";

const DAYS = ["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"];
const emptySchedule = () => DAYS.map((_,i)=>({ dayOfWeek:i, startTime:"09:00", endTime:"18:00", breakStart:"13:00", breakEnd:"14:00", isWorkingDay: i!==0 }));

export default function Employees() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";
  const canEditSchedules = ["admin","recepcionista","profesional"].includes(user?.role);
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
    (v.schedules||[]).forEach(s=>{ if(s.isWorkingDay){ if(!s.startTime||!s.endTime||s.startTime>=s.endTime) e.schedules="Horario inválido"; if(s.breakStart&&s.breakEnd && !(s.startTime<=s.breakStart && s.breakStart<s.breakEnd && s.breakEnd<=s.endTime)) e.schedules="Descanso fuera de jornada"; }});
    setErrors(e); return Object.keys(e).length===0;
  };
  const onChange = (k,v)=>{ const n={...form,[k]:v}; setForm(n); validate(n); };
  const setSched = (idx, key, val)=>{ const sched=[...form.schedules]; sched[idx]={...sched[idx],[key]:val}; onChange("schedules", sched); };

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
      <div className="page-header"><div><h1 className="page-title">Empleados y Turnos</h1><p className="page-subtitle">Gestiona profesionales, servicios asignados y jornadas laborales.</p></div></div>
      {(canManage || canEditSchedules) && <div className="card mb-16"><div className="card-header"><h3 className="card-title">{editing?"Editar empleado / turnos":"Nuevo empleado"}</h3></div>
        <form className="form" onSubmit={submit}>
          <div className="grid2">
            <div className="field"><label>Nombre</label><input disabled={!canManage && !!editing} className={errors.fullName?"error":""} value={form.fullName} onChange={e=>onChange("fullName",e.target.value)} />{errors.fullName&&<div className="error-text">{errors.fullName}</div>}</div>
            <div className="field"><label>Especialidad</label><input disabled={!canManage && !!editing} className={errors.specialty?"error":""} value={form.specialty} onChange={e=>onChange("specialty",e.target.value)} />{errors.specialty&&<div className="error-text">{errors.specialty}</div>}</div>
          </div>
          <div className="grid2">
            <div className="field"><label>Email</label><input disabled={!canManage && !!editing} value={form.email} onChange={e=>onChange("email",e.target.value)} /></div>
            <div className="field"><label>Teléfono</label><input disabled={!canManage && !!editing} value={form.phone} onChange={e=>onChange("phone",e.target.value)} /></div>
          </div>
          {canManage && <div className="field"><label>Servicios asignados</label><select multiple value={form.serviceIds} onChange={e=>onChange("serviceIds", Array.from(e.target.selectedOptions).map(o=>o.value))} style={{minHeight:90}}>{services.map(s=><option key={s._id} value={s._id}>{s.name}</option>)}</select><div className="help-text">Usa Ctrl/Cmd para seleccionar múltiples servicios.</div></div>}
          <div className="field"><label>Jornada laboral semanal</label>{errors.schedules&&<div className="error-text" style={{marginBottom:8}}>{errors.schedules}</div>}
            <div className="table-wrap"><table><thead><tr><th>Día</th><th>Labora</th><th>Inicio</th><th>Fin</th><th>Descanso inicio</th><th>Descanso fin</th></tr></thead><tbody>
              {form.schedules.map((s,idx)=><tr key={s.dayOfWeek}><td>{DAYS[s.dayOfWeek]}</td><td><input type="checkbox" checked={s.isWorkingDay} onChange={e=>setSched(idx,"isWorkingDay",e.target.checked)} /></td>
                <td><input type="time" value={s.startTime||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"startTime",e.target.value)} /></td>
                <td><input type="time" value={s.endTime||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"endTime",e.target.value)} /></td>
                <td><input type="time" value={s.breakStart||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"breakStart",e.target.value)} /></td>
                <td><input type="time" value={s.breakEnd||""} disabled={!s.isWorkingDay} onChange={e=>setSched(idx,"breakEnd",e.target.value)} /></td></tr>)}
            </tbody></table></div>
          </div>
          <div className="actions"><button className="btn" type="submit">{editing?"Actualizar":"Crear empleado"}</button>{editing&&<button type="button" className="btn secondary" onClick={()=>{setEditing(null);setForm({fullName:"",specialty:"",email:"",phone:"",serviceIds:[],schedules:emptySchedule()});}}>Cancelar</button>}</div>
        </form>
      </div>}
      <div className="card"><div className="table-wrap"><table><thead><tr><th>Nombre</th><th>Especialidad</th><th>Estado</th>{(canManage||canEditSchedules)&&<th>Acciones</th>}</tr></thead><tbody>
        {items.length===0 && <tr><td colSpan={(canManage||canEditSchedules)?4:3} className="table-empty">No hay empleados registrados.</td></tr>}
        {items.map(emp=><tr key={emp._id}><td>{emp.fullName}</td><td>{emp.specialty}</td><td><span className={`badge ${emp.isActive?"badge-success":"badge-gray"}`}>{emp.isActive?"Activo":"Inactivo"}</span></td>{(canManage||canEditSchedules)&&<td className="actions"><button className="btn sm secondary" onClick={()=>edit(emp)}>Editar / Turnos</button>{canManage&&<button className="btn sm danger" onClick={()=>remove(emp._id)}>Eliminar</button>}</td>}</tr>)}
      </tbody></table></div></div>
    </div>
  );
}
