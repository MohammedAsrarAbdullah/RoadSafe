const router = require("express").Router();
const c = require("../controllers/dashboard.controller");

router.get("/filters", c.filters);
router.get("/eda", c.eda);
router.get("/map", c.map);
router.get("/boundaries", c.boundaries);
router.get("/district/:name", c.district);
router.get("/compare", c.compare);

module.exports = router;
