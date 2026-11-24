const DashboardService = require("../services/DashboardService");

const metrics = async (req, res, next) => {
  try {
    const period = req.query.period || "month";
    res.json({ status: "success", data: await DashboardService.metrics(req.user, period) });
  } catch (e) { next(e); }
};

module.exports = { metrics };
