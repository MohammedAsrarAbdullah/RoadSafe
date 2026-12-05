const router = require("express").Router();
const c = require("../controllers/ranking.controller");

router.get("/", c.list);
router.get("/compare", c.compare);
router.get("/:id", c.detail);

module.exports = router;
