const AppError = require("../src/utils/AppError");

const ROLES = ["admin", "recepcionista", "profesional", "cliente"];

const isOwnEmployee = (user, resource) => {
  if (!user?.linkedEmployeeId) return false;
  const resEmp = resource?.employeeId || resource?.id || resource?._id;
  return resEmp && String(user.linkedEmployeeId) === String(resEmp);
};

const isOwnClient = (user, resource) => {
  if (!user?.linkedClientId) return false;
  const resClient = resource?.clientId || resource?.id || resource?._id;
  return resClient && String(user.linkedClientId) === String(resClient);
};

const MATRIX = {
  "users:manage": { admin: "all" },
  "clients:read": { admin: "all", recepcionista: "all", profesional: "all", cliente: "own" },
  "clients:create": { admin: "all", recepcionista: "all" },
  "clients:update": { admin: "all", recepcionista: "all", cliente: "own" },
  "clients:delete": { admin: "all", recepcionista: "all" },
  "employees:read": { admin: "all", recepcionista: "all", profesional: "own", cliente: "all" },
  "employees:create": { admin: "all" },
  "employees:update": { admin: "all", profesional: "own" },
  "employees:delete": { admin: "all" },
  "services:read": { admin: "all", recepcionista: "all", profesional: "all", cliente: "all" },
  "services:manage": { admin: "all" },
  "schedules:read": { admin: "all", recepcionista: "all", profesional: "own", cliente: "all" },
  "schedules:manage": { admin: "all", recepcionista: "all", profesional: "own" },
  "availability:read": { admin: "all", recepcionista: "all", profesional: "all", cliente: "all" },
  "appointments:read": { admin: "all", recepcionista: "all", profesional: "own", cliente: "own" },
  "appointments:create": { admin: "all", recepcionista: "all", profesional: "own", cliente: "own" },
  "appointments:reschedule": { admin: "all", recepcionista: "all", profesional: "own", cliente: "own" },
  "appointments:cancel": { admin: "all", recepcionista: "all", profesional: "own", cliente: "own" },
  "appointments:status": { admin: "all", recepcionista: "all", profesional: "own" },
  "dashboard:read": { admin: "all", recepcionista: "operational", profesional: "own" },
};

class AuthorizationPolicy {
  static authorize(user, action, resource = null) {
    if (!user) throw new AppError("Authentication required", 401);
    if (!ROLES.includes(user.role)) throw new AppError("Invalid role", 403);

    const rule = MATRIX[action];
    const scope = rule ? rule[user.role] : null;
    if (!scope) throw new AppError("No tienes permisos para realizar esta acción", 403);

    if (scope === "all" || scope === "operational") return true;
    if (scope === "own") {
      if (action.startsWith("employees") || action.startsWith("schedules") || action === "dashboard:read") {
        if (isOwnEmployee(user, resource)) return true;
      }
      if (action.startsWith("clients")) {
        if (isOwnClient(user, resource)) return true;
      }
      if (action.startsWith("appointments")) {
        if (user.role === "profesional" && isOwnEmployee(user, resource)) return true;
        if (user.role === "cliente" && isOwnClient(user, resource)) return true;
      }
      if (resource == null) return true; // scope resolved later by query filter
      throw new AppError("No tienes permisos para realizar esta acción", 403);
    }

    throw new AppError("No tienes permisos para realizar esta acción", 403);
  }

  static scopeFilter(user, action) {
    const scope = MATRIX[action]?.[user?.role];
    if (scope === "own") {
      if (user.role === "profesional" && user.linkedEmployeeId) return { employeeId: user.linkedEmployeeId };
      if (user.role === "cliente" && user.linkedClientId) return { clientId: user.linkedClientId };
      return { _id: null };
    }
    return {};
  }
}

module.exports = AuthorizationPolicy;
module.exports.MATRIX = MATRIX;
module.exports.ROLES = ROLES;
