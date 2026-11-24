const AppError = require("../utils/AppError");
const { requireFields } = require("./common");

const validateService = (body, partial = false) => {
  if (!partial) requireFields(body, ["name", "durationMinutes", "price"]);
  if (body.durationMinutes !== undefined && Number(body.durationMinutes) <= 0) {
    throw new AppError("La duración debe ser mayor a 0 y el costo no puede ser negativo", 400);
  }
  if (body.price !== undefined && Number(body.price) < 0) {
    throw new AppError("La duración debe ser mayor a 0 y el costo no puede ser negativo", 400);
  }
};
module.exports = { validateService };
