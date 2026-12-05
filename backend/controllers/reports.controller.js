const reports = require("../services/report.service");
const {positiveInt} = require("../middleware/validation.middleware");

module.exports = {
    get: async (req, res) =>
        res.json({success: true, data: await reports.get(positiveInt(req.params.id), req.user)})
};
