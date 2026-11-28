const validator = require("validator");
const AppError = require("../utils/AppError");

const requireFields = (obj, fields) => {
  for (const f of fields) {
    if (obj[f] === undefined || obj[f] === null || obj[f] === "") {
      throw new AppError(`El campo ${f} es obligatorio`, 400);
    }
  }
};

const isEmail = (email) => validator.isEmail(String(email || ""));
const isStrongPassword = (p) => typeof p === "string" && p.length >= 6;
const normalizeEmail = (email) => validator.normalizeEmail(String(email || "")) || String(email).toLowerCase().trim();
const isValidPhone = (phone) => {
  const normalized = String(phone || "").trim().replace(/[^\d+]/g, "");
  return Boolean(normalized) && validator.isMobilePhone(normalized, "any", { strictMode: false });
};

module.exports = { requireFields, isEmail, isStrongPassword, normalizeEmail, isValidPhone };
