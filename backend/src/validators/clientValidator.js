const AppError = require("../utils/AppError");
const { requireFields, isEmail } = require("./common");

const validateClient = (body, partial = false) => {
  if (!partial) requireFields(body, ["fullName", "email", "phone"]);
  if (body.email && !isEmail(body.email)) throw new AppError("Correo inválido", 400);
  if (body.phone !== undefined && String(body.phone).trim() === "") throw new AppError("El teléfono es obligatorio", 400);
};
module.exports = { validateClient };
