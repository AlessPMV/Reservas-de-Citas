import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import validator from "validator";
import { toast } from "react-toastify";
import { useAuth } from "../context/AuthContext";

export default function RegisterTenant() {
  const { registerTenant } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ organizationName: "", businessType: "", adminName: "", email: "", password: "", phone: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = (values = form) => {
    const e = {};
    if (!values.organizationName) e.organizationName = "Nombre de organización obligatorio";
    if (!values.adminName) e.adminName = "Nombre de administrador obligatorio";
    if (!values.email) e.email = "Correo obligatorio";
    else if (!validator.isEmail(values.email)) e.email = "Correo inválido";
    if (!values.password) e.password = "Contraseña obligatoria";
    else if (values.password.length < 6) e.password = "Mínimo 6 caracteres";
    if (values.phone && !validator.isMobilePhone(values.phone, "any")) e.phone = "Teléfono inválido";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onChange = (k, v) => { const next = { ...form, [k]: v }; setForm(next); validate(next); };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const result = await registerTenant(form);
      toast.success("Organización registrada");
      nav(result?.user?.role === "cliente" ? "/calendar" : "/");
    } catch (err) {
      toast.error(err?.response?.data?.message || "No se pudo registrar la organización");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card wide">
        <div className="auth-brand"><span className="logo-dot"></span>ReservaCitas</div>
        <h1 className="auth-title">Registrar organización</h1>
        <p className="auth-subtitle">Crea tu espacio SaaS y la cuenta de administrador inicial.</p>
        <form className="form" onSubmit={onSubmit} noValidate>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Nombre de la organización</label><input className={errors.organizationName?"error":""} value={form.organizationName} onChange={(e)=>onChange("organizationName",e.target.value)} />{errors.organizationName&&<div className="error-text">{errors.organizationName}</div>}</div>
            <div className="field"><label>Tipo de negocio</label><input value={form.businessType} onChange={(e)=>onChange("businessType",e.target.value)} placeholder="Clínica, barbería, etc." /></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Nombre del administrador</label><input className={errors.adminName?"error":""} value={form.adminName} onChange={(e)=>onChange("adminName",e.target.value)} />{errors.adminName&&<div className="error-text">{errors.adminName}</div>}</div>
            <div className="field"><label>Teléfono</label><input className={errors.phone?"error":""} value={form.phone} onChange={(e)=>onChange("phone",e.target.value)} />{errors.phone&&<div className="error-text">{errors.phone}</div>}</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="field"><label>Correo electrónico</label><input className={errors.email?"error":""} value={form.email} onChange={(e)=>onChange("email",e.target.value)} />{errors.email&&<div className="error-text">{errors.email}</div>}</div>
            <div className="field"><label>Contraseña</label><input type="password" className={errors.password?"error":""} value={form.password} onChange={(e)=>onChange("password",e.target.value)} />{errors.password&&<div className="error-text">{errors.password}</div>}</div>
          </div>
          <button className="btn" disabled={submitting}>{submitting?"Registrando...":"Crear organización"}</button>
        </form>
        <p className="auth-footer">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
      </div>
    </div>
  );
}
