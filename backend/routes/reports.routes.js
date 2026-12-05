const router = require("express").Router();
const c = require("../controllers/reports.controller");
const {requireUser} = require("../middleware/activeRole.middleware");

router.get("/:id", requireUser, c.get);

module.exports = router;
