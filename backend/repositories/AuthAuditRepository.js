const BaseRepository = require("./BaseRepository");
const AuthAudit = require("../models/AuthAudit");
class AuthAuditRepository extends BaseRepository { constructor() { super(AuthAudit); } }
module.exports = new AuthAuditRepository();
