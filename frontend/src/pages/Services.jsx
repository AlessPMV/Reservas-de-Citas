import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Stethoscope } from "lucide-react";
import { fetchServices, createService, updateService, deleteService, deactivateService } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { confirmAction } from "../utils/alerts";

export default function Services() {
  const { user } = useAuth();
  const canManage = user?.role === "admin";
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name:"", description:"", durationMinutes:30, price:0, color:"#0066CC" });
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});

  const load = async () => { try { const {data}=await fetchServices(); setItems(data.data || []); } catch(e){ toast.error(e?.response?.data?.message||"Error cargando servicios"); } };
  useEffect(()=>{ load(); },[]); // eslint-disable-line

  const validate = (v=form) => { const e={}; if(!v.name) e.name="Obligatorio"; if(Number(v.durationMinutes)<=0) e.durationMinutes="La duración debe ser mayor a 0"; if(Number(v.price)<0) e.price="El costo no puede ser negativo"; setErrors(e); return Object.keys(e).length===0; };
  const onChange = (k,v)=>{ const n={...form,[k]:v}; setForm(n); validate(n); };

  const submit = async (e) => {
    e.preventDefault(); if(!validate()) return;
    try {
      const payload = { ...form, durationMinutes:Number(form.durationMinutes), price:Number(form.price) };
      if (editing) await updateService(editing, payload); else await createService(payload);
      toast.success(editing?"Servicio actualizado":"Servicio creado");
      setForm({ name:"", description:"", durationMinutes:30, price:0, color:"#0066CC" }); setEditing(null); load();
    } catch(err){ toast.error(err?.response?.data?.message||"Error guardando servicio"); }
  };

  const edit = (s)=>{ setEditing(s._id); setForm({ name:s.name||"", description:s.description||"", durationMinutes:s.durationMinutes||30, price:s.price||0, color:s.color||"#0066CC" }); };
  const remove = async (id) => {
    const ok = await confirmAction({ title:"Eliminar servicio", text:"Si está en citas programadas se ofrecerá desactivación." });
    if(!ok) return;
    try { await deleteService(id); toast.success("Servicio eliminado"); load(); }
    catch(err){
      if (err?.response?.status===409 && err?.response?.data?.details?.canDeactivate) {
        const ok2 = await confirmAction({ title:"Servicio en uso", text:"No se puede eliminar físicamente. ¿Deseas desactivarlo?", confirmText:"Desactivar" });
        if(ok2){ await deactivateService(id); toast.success("Servicio desactivado"); load(); }
      } else toast.error(err?.response?.data?.message||"Error eliminando");
    }
  };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title inline-flex items-center gap-2"><Stethoscope size={22} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Servicios</h1><p className="page-subtitle">Catálogo de servicios, duración y precio.</p></div></div>
      {canManage && <div className="card mb-16"><div className="card-header"><h3 className="card-title">{editing?"Editar servicio":"Nuevo servicio"}</h3></div>
        <form className="form" onSubmit={submit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Nombre</label><input className={errors.name?"error":""} value={form.name} onChange={e=>onChange("name",e.target.value)} />{errors.name&&<div className="error-text">{errors.name}</div>}</div>
            <div className="field"><label>Duración (min)</label><input type="number" min="1" className={errors.durationMinutes?"error":""} value={form.durationMinutes} onChange={e=>onChange("durationMinutes",e.target.value)} />{errors.durationMinutes&&<div className="error-text">{errors.durationMinutes}</div>}</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Precio</label><input type="number" min="0" step="0.01" className={errors.price?"error":""} value={form.price} onChange={e=>onChange("price",e.target.value)} />{errors.price&&<div className="error-text">{errors.price}</div>}</div>
            <div className="field"><label>Descripción</label><input value={form.description} onChange={e=>onChange("description",e.target.value)} /></div>
          </div>
          <div className="actions"><button className="btn" type="submit">{editing?"Actualizar":"Crear servicio"}</button>{editing&&<button type="button" className="btn secondary" onClick={()=>{setEditing(null);setForm({name:"",description:"",durationMinutes:30,price:0,color:"#0066CC"});}}>Cancelar</button>}</div>
        </form>
      </div>}
      <div className="card"><div className="table-wrap overflow-x-auto"><table className="min-w-[640px]"><thead><tr><th>Servicio</th><th>Duración</th><th>Precio</th><th>Estado</th>{canManage&&<th>Acciones</th>}</tr></thead><tbody>
        {items.length===0 && <tr><td colSpan={canManage?5:4} className="table-empty">No hay servicios registrados.</td></tr>}
        {items.map(s=><tr key={s._id}><td>{s.name}</td><td>{s.durationMinutes} min</td><td>S/ {s.price}</td><td><span className={`badge ${s.isActive?"badge-success":"badge-gray"}`}>{s.isActive?"Activo":"Inactivo"}</span></td>{canManage&&<td className="actions"><button className="btn sm secondary" onClick={()=>edit(s)}>Editar</button><button className="btn sm danger" onClick={()=>remove(s._id)}>Eliminar</button></td>}</tr>)}
      </tbody></table></div></div>
    </div>
  );
}
