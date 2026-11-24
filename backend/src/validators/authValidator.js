const AppError = require("../utils/AppError");
const { requireFields, isEmail, isStrongPassword } = require("./common");

const validateRegisterTenant = (body) => {
  requireFields(body, ["organizationName", "adminName", "email", "password"]);
  if (!isEmail(body.email)) throw new AppError("Correo inválido", 400);
  if (!isStrongPassword(body.password)) throw new AppError("La contraseña debe tener al menos 6 caracteres", 400);
};

const validateLogin = (body) => {
  requireFields(body, ["email", "password"]);
  if (!isEmail(body.email)) throw new AppError("Credenciales inválidas", 400);
};

module.exports = { validateRegisterTenant, validateLogin };
