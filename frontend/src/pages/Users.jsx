import { useEffect, useState } from "react";
import validator from "validator";
import { toast } from "react-toastify";
import { Users as UsersIcon } from "lucide-react";
import { fetchUsers, createUser, updateUserRole, updateUserStatus, deleteUser } from "../api/users";
import { confirmDialog } from "../utils/alerts";

const ROLES = ["admin","recepcionista","profesional","cliente"];
const roleLabel = { admin:"Administrador", recepcionista:"Recepcionista", profesional:"Profesional", cliente:"Cliente" };

export default function Users() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ fullName:"", email:"", password:"", role:"recepcionista" });
  const [errors, setErrors] = useState({});

  const load = async () => { try { const {data}=await fetchUsers(); setItems(data.data || []); } catch(e){ toast.error(e?.response?.data?.message||"Error cargando usuarios"); } };
  useEffect(()=>{ load(); },[]); // eslint-disable-line

  const validate = (v=form) => { const e={}; if(!v.fullName) e.fullName="Obligatorio"; if(!v.email||!validator.isEmail(v.email)) e.email="Correo inválido"; if(!v.password||v.password.length<6) e.password="Mínimo 6 caracteres"; if(!ROLES.includes(v.role)) e.role="Rol inválido"; setErrors(e); return Object.keys(e).length===0; };
  const onChange = (k,v)=>{ const n={...form,[k]:v}; setForm(n); validate(n); };

  const submit = async (e) => {
    e.preventDefault(); if(!validate()) return;
    try { await createUser(form); toast.success("Usuario creado"); setForm({fullName:"",email:"",password:"",role:"recepcionista"}); load(); }
    catch(err){ toast.error(err?.response?.data?.message||"Error creando usuario"); }
  };

  const changeRole = async (u, role) => {
    const ok = await confirmDialog({ title:"Cambiar rol", text:`Cambiar rol de ${u.fullName} a ${roleLabel[role]||role}. Se revocará la sesión activa.`, confirmText:"Cambiar" });
    if(!ok) { load(); return; }
    try { await updateUserRole(u._id, role); toast.success("Rol actualizado"); load(); } catch(e){ toast.error(e?.response?.data?.message||"Error"); load(); }
  };
  const toggleStatus = async (u) => {
    const ok = await confirmDialog({ title: u.isActive?"Desactivar usuario":"Activar usuario", text:"Se forzará re-login si la sesión está activa.", confirmText:"Confirmar" });
    if(!ok) return;
    try { await updateUserStatus(u._id, !u.isActive); toast.success("Estado actualizado"); load(); } catch(e){ toast.error(e?.response?.data?.message||"Error"); }
  };
  const removeUser = async (u) => {
    const ok = await confirmDialog({ title:"Eliminar usuario", text:`¿Eliminar a ${u.fullName}? Esta acción no se puede deshacer.`, confirmText:"Eliminar" });
    if(!ok) return;
    try { await deleteUser(u._id); toast.success("Usuario eliminado"); load(); } catch(e){ toast.error(e?.response?.data?.message||"Error"); }
  };


  return (
    <div>
      <div className="page-header"><div><h1 className="page-title inline-flex items-center gap-2"><UsersIcon size={22} className="text-[#0066CC]" strokeWidth={2} aria-hidden="true" />Usuarios y Roles</h1><p className="page-subtitle">Administra accesos y perfiles dentro de tu organización.</p></div></div>
      <div className="card mb-16"><div className="card-header"><h3 className="card-title">Nuevo usuario</h3></div>
        <form className="form" onSubmit={submit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Nombre</label><input className={errors.fullName?"error":""} value={form.fullName} onChange={e=>onChange("fullName",e.target.value)} />{errors.fullName&&<div className="error-text">{errors.fullName}</div>}</div>
            <div className="field"><label>Correo</label><input className={errors.email?"error":""} value={form.email} onChange={e=>onChange("email",e.target.value)} />{errors.email&&<div className="error-text">{errors.email}</div>}</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Contraseña</label><input type="password" className={errors.password?"error":""} value={form.password} onChange={e=>onChange("password",e.target.value)} />{errors.password&&<div className="error-text">{errors.password}</div>}</div>
            <div className="field"><label>Rol</label><select value={form.role} onChange={e=>onChange("role",e.target.value)}>{ROLES.map(r=><option key={r} value={r}>{roleLabel[r]}</option>)}</select></div>
          </div>
          <div><button className="btn" type="submit">Crear usuario</button></div>
        </form>
      </div>
      <div className="card"><div className="table-wrap overflow-x-auto"><table className="min-w-[640px]"><thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
        {items.length===0 && <tr><td colSpan="5" className="table-empty">No hay usuarios.</td></tr>}
        {items.map(u=><tr key={u._id}><td>{u.fullName}</td><td>{u.email}</td><td><select value={u.role} onChange={e=>changeRole(u,e.target.value)} style={{padding:"8px 10px",border:"1px solid var(--border)",borderRadius:8}}>{ROLES.map(r=><option key={r} value={r}>{roleLabel[r]}</option>)}</select></td><td><span className={`badge ${u.isActive?"badge-success":"badge-gray"}`}>{u.isActive?"Activo":"Inactivo"}</span></td><td className="actions"><button className="btn sm warn" onClick={()=>toggleStatus(u)}>{u.isActive?"Desactivar":"Activar"}</button><button className="btn sm danger" onClick={()=>removeUser(u)}>Eliminar</button></td></tr>)}
      </tbody></table></div></div>
    </div>
  );
}
