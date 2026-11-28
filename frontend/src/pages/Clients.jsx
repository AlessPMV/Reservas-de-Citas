import { useEffect, useState } from "react";
import validator from "validator";
import { toast } from "react-toastify";
import { Users } from "lucide-react";
import { fetchClients, createClient, updateClient, deleteClient, deactivateClient } from "../api/clients";
import { useAuth } from "../context/AuthContext";
import { confirmAction } from "../utils/alerts";

export default function Clients() {
  const { user } = useAuth();
  const canEdit = ["admin","recepcionista"].includes(user?.role);
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ fullName:"", email:"", phone:"", documentId:"", notes:"" });
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});

  const load = async () => { try { const {data}=await fetchClients(); setItems(data.data || []); } catch(e){ toast.error(e?.response?.data?.message||"Error cargando clientes"); } };
  useEffect(()=>{ load(); },[]); // eslint-disable-line

  const isValidPhone = (value) => validator.isMobilePhone(String(value || "").trim().replace(/[^0-9+]/g, ""), "any", { strictMode: false });
  const validate = (v=form) => {
    const e={};
    if(!v.fullName) e.fullName="Obligatorio";
    if(!v.email) e.email="Obligatorio"; else if(!validator.isEmail(v.email)) e.email="Correo inválido";
    if(!v.phone) e.phone="Obligatorio"; else if(!isValidPhone(v.phone)) e.phone="Teléfono inválido";
    setErrors(e); return Object.keys(e).length===0;
  };
  const onChange = (k,v)=>{ const n={...form,[k]:v}; setForm(n); validate(n); };

  const submit = async (e) => {
    e.preventDefault(); if(!validate()) return;
    try {
      if (editing) await updateClient(editing, form); else await createClient(form);
      toast.success(editing?"Cliente actualizado":"Cliente creado");
      setForm({ fullName:"", email:"", phone:"", documentId:"", notes:"" }); setEditing(null); load();
    } catch(err){ toast.error(err?.response?.data?.message||"Error guardando cliente"); }
  };

  const edit = (c)=>{ setEditing(c._id); setForm({ fullName:c.fullName||"", email:c.email||"", phone:c.phone||"", documentId:c.documentId||"", notes:c.notes||"" }); };
  const remove = async (id) => {
    const ok = await confirmAction({ title:"Eliminar cliente", text:"Si tiene historial, se ofrecerá desactivación." });
    if(!ok) return;
    try { await deleteClient(id); toast.success("Cliente eliminado"); load(); }
    catch(err){
      if (err?.response?.status===409 && err?.response?.data?.details?.canDeactivate) {
        const ok2 = await confirmAction({ title:"Cliente con historial", text:"No se puede eliminar físicamente. ¿Deseas desactivarlo?", confirmText:"Desactivar" });
        if (ok2) { await deactivateClient(id); toast.success("Cliente desactivado"); load(); }
      } else toast.error(err?.response?.data?.message||"Error eliminando");
    }
  };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title inline-flex items-center gap-2"><Users size={22} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Clientes</h1><p className="page-subtitle">Gestiona la información de tus clientes.</p></div></div>
      {canEdit && <div className="card mb-16"><div className="card-header"><h3 className="card-title">{editing?"Editar cliente":"Nuevo cliente"}</h3></div>
        <form className="form" onSubmit={submit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Nombre</label><input className={errors.fullName?"error":""} value={form.fullName} onChange={e=>onChange("fullName",e.target.value)} />{errors.fullName&&<div className="error-text">{errors.fullName}</div>}</div>
            <div className="field"><label>Correo</label><input className={errors.email?"error":""} value={form.email} onChange={e=>onChange("email",e.target.value)} />{errors.email&&<div className="error-text">{errors.email}</div>}</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Teléfono</label><input className={errors.phone?"error":""} value={form.phone} onChange={e=>onChange("phone",e.target.value)} />{errors.phone&&<div className="error-text">{errors.phone}</div>}</div>
            <div className="field"><label>Documento</label><input value={form.documentId} onChange={e=>onChange("documentId",e.target.value)} /></div>
          </div>
          <div className="field"><label>Notas</label><input value={form.notes} onChange={e=>onChange("notes",e.target.value)} /></div>
          <div className="actions"><button className="btn" type="submit">{editing?"Actualizar":"Crear cliente"}</button>{editing&&<button type="button" className="btn secondary" onClick={()=>{setEditing(null);setForm({fullName:"",email:"",phone:"",documentId:"",notes:""});}}>Cancelar</button>}</div>
        </form>
      </div>}
      <div className="card"><div className="table-wrap overflow-x-auto"><table className="min-w-[640px]"><thead><tr><th>Nombre</th><th>Email</th><th>Teléfono</th><th>Estado</th>{canEdit&&<th>Acciones</th>}</tr></thead><tbody>
        {items.length===0 && <tr><td colSpan={canEdit?5:4} className="table-empty">No hay clientes registrados.</td></tr>}
        {items.map(c=><tr key={c._id}><td>{c.fullName}</td><td>{c.email}</td><td>{c.phone}</td><td><span className={`badge ${c.isActive?"badge-success":"badge-gray"}`}>{c.isActive?"Activo":"Inactivo"}</span></td>{canEdit&&<td className="actions"><button className="btn sm secondary" onClick={()=>edit(c)}>Editar</button><button className="btn sm danger" onClick={()=>remove(c._id)}>Eliminar</button></td>}</tr>)}
      </tbody></table></div></div>
    </div>
  );
}
