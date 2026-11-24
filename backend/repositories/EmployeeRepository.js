const BaseRepository = require("./BaseRepository");
const Employee = require("../models/Employee");
class EmployeeRepository extends BaseRepository { constructor() { super(Employee); } }
module.exports = new EmployeeRepository();
