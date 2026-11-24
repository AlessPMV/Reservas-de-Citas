const BaseRepository = require("./BaseRepository");
const WorkSchedule = require("../models/WorkSchedule");
class WorkScheduleRepository extends BaseRepository { constructor() { super(WorkSchedule); } }
module.exports = new WorkScheduleRepository();
