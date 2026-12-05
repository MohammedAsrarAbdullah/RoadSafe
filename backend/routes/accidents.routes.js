const express = require("express");

const router = express.Router();

const {
    getAllAccidents
} = require("../controllers/accidents.controller");

router.get("/", getAllAccidents);

module.exports = router;