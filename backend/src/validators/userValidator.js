const AppError = require("../utils/AppError");
const { requireFields, isEmail, isStrongPassword } = require("./common");
const ROLES = ["admin", "recepcionista", "profesional", "cliente"];

const validateCreateUser = (body) => {
  requireFields(body, ["fullName", "email", "password", "role"]);
  if (!isEmail(body.email)) throw new AppError("Correo inválido", 400);
  if (!isStrongPassword(body.password)) throw new AppError("La contraseña debe tener al menos 6 caracteres", 400);
  if (!ROLES.includes(body.role)) throw new AppError("Rol inválido", 400);
};
const validateUpdateRole = (body) => {
  requireFields(body, ["role"]);
  if (!ROLES.includes(body.role)) throw new AppError("Rol inválido", 400);
};
const validateUpdateStatus = (body) => {
  if (typeof body.isActive !== "boolean") throw new AppError("Estado inválido (isActive debe ser booleano)", 400);
};
module.exports = { validateCreateUser, validateUpdateRole, validateUpdateStatus, ROLES };
