const path = require("path");
const express = require("express");
const cors = require("cors");

const usersRoutes = require("./routes/users.routes");
const accidentsRoutes = require("./routes/accidents.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const hotspotsRoutes = require("./routes/hotspots.routes");
const investigationsRoutes = require("./routes/investigations.routes");
const interventionRoutes = require("./routes/intervention.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const rankingRoutes = require("./routes/ranking.routes");
const recommendationsRoutes = require("./routes/recommendations.routes");
const reportsRoutes = require("./routes/reports.routes");
const {attachUser} = require("./middleware/activeRole.middleware");
const {notFound, errorHandler} = require("./middleware/error.middleware");

const app = express();

app.use(cors());
app.use(express.json({limit: "200kb"}));

// The web pages and uploaded photos are served by the same server
app.use(express.static(path.join(__dirname, "../frontend")));
// Keep legacy photo URLs readable; all newly uploaded photos are stored in MySQL.
app.use("/uploads/investigations", express.static(path.join(__dirname, "uploads/investigations")));

app.get("/api/health", (req, res) => {
    res.json({message: "RoadSafe AI Backend is running 🚦"});
});

// API routes
app.use("/api", attachUser);
app.use("/api/users", usersRoutes);
app.use("/api/accidents", accidentsRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/hotspots", hotspotsRoutes);
app.use("/api/investigations", investigationsRoutes);
app.use("/api/interventions", interventionRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/ranking", rankingRoutes);
app.use("/api/recommendations", recommendationsRoutes);
app.use("/api/reports", reportsRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
