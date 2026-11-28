import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import validator from "validator";
import { toast } from "react-toastify";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: "", password: "", tenantSlug: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = (values = form) => {
    const e = {};
    if (!values.email) e.email = "El correo es obligatorio";
    else if (!validator.isEmail(values.email)) e.email = "Correo inválido";
    if (!values.password) e.password = "La contraseña es obligatoria";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onChange = (k, v) => {
    const next = { ...form, [k]: v };
    setForm(next);
    validate(next);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const result = await login(form);
      toast.success("Sesión iniciada");
      nav(result?.user?.role === "cliente" ? "/calendar" : "/");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Credenciales inválidas");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand"><span className="logo-dot"></span>ReservaCitas</div>
        <h1 className="auth-title">Iniciar sesión</h1>
        <p className="auth-subtitle">Accede a tu organización para gestionar reservas y citas.</p>
        <form className="form" onSubmit={onSubmit} noValidate>
          <div className="field">
            <label>Correo electrónico</label>
            <input className={errors.email ? "error" : ""} value={form.email} onChange={(e) => onChange("email", e.target.value)} placeholder="tu@correo.com" />
            {errors.email && <div className="error-text">{errors.email}</div>}
          </div>
          <div className="field">
            <label>Contraseña</label>
            <input type="password" className={errors.password ? "error" : ""} value={form.password} onChange={(e) => onChange("password", e.target.value)} placeholder="••••••••" />
            {errors.password && <div className="error-text">{errors.password}</div>}
          </div>
          <div className="field">
            <label>Slug de organización <span className="muted">(opcional)</span></label>
            <input value={form.tenantSlug} onChange={(e) => onChange("tenantSlug", e.target.value)} placeholder="clinica-dental-sonrisa" />
          </div>
          <button className="btn block" disabled={submitting}>{submitting ? "Ingresando..." : "Iniciar sesión"}</button>
        </form>
        <p className="auth-footer">¿Nueva organización? <Link to="/register-tenant">Regístrala aquí</Link></p>
      </div>
    </div>
  );
}
