const BaseRepository = require("./BaseRepository");
const Service = require("../models/Service");
class ServiceRepository extends BaseRepository { constructor() { super(Service); } }
module.exports = new ServiceRepository();
