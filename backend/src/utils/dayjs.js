const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const isBetween = require("dayjs/plugin/isBetween");
const customParseFormat = require("dayjs/plugin/customParseFormat");
dayjs.extend(utc); dayjs.extend(timezone); dayjs.extend(isBetween); dayjs.extend(customParseFormat);
module.exports = dayjs;
