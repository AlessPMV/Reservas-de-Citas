const dayjs = require("../utils/dayjs");
const AppError = require("../utils/AppError");
const AuthorizationPolicy = require("../../policies/AuthorizationPolicy");
const AppointmentRepository = require("../../repositories/AppointmentRepository");

class DashboardService {
  async metrics(currentUser, period = "month") {
    AuthorizationPolicy.authorize(currentUser, "dashboard:read");
    const now = dayjs();
    let start = null;
    if (period === "week") start = now.startOf("week").toDate();
    else if (period === "month") start = now.startOf("month").toDate();
    else if (period === "today") start = now.startOf("day").toDate();
    else if (period === "all") start = null;
    else throw new AppError("Periodo inválido", 400);

    const match = {};
    if (start) match.startTime = { $gte: start, $lte: now.endOf("day").toDate() };

    const scope = AuthorizationPolicy.scopeFilter(currentUser, "dashboard:read");
    Object.assign(match, scope);

    const byStatus = await AppointmentRepository.aggregate(currentUser.tenantId, [
      { $match: match },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const statusCounts = { programada: 0, confirmada: 0, completada: 0, cancelada: 0, no_asistio: 0 };
    byStatus.forEach((r) => { statusCounts[r._id] = r.count; });
    const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);

    const topServices = await AppointmentRepository.aggregate(currentUser.tenantId, [
      { $match: match },
      { $group: { _id: "$serviceId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: "services", localField: "_id", foreignField: "_id", as: "service" } },
      { $unwind: { path: "$service", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, serviceId: "$_id", name: "$service.name", count: 1 } },
    ]);

    const frequentClients = await AppointmentRepository.aggregate(currentUser.tenantId, [
      { $match: match },
      { $group: { _id: "$clientId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: "clients", localField: "_id", foreignField: "_id", as: "client" } },
      { $unwind: { path: "$client", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, clientId: "$_id", name: "$client.fullName", count: 1 } },
    ]);

    return {
      period,
      total,
      byStatus: statusCounts,
      topServices: topServices.map((s) => ({ ...s, name: s.name || "Sin datos" })),
      frequentClients: frequentClients.map((c) => ({ ...c, name: c.name || "Sin datos" })),
    };
  }
}

module.exports = new DashboardService();
