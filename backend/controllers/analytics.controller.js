const analyticsService = require("../services/analytics.service");

async function getOverview(req, res) {
    try {
        const overview = await analyticsService.getOverview();

        res.status(200).json({
            success: true,
            data: overview
        });

    } catch (error) {
        console.error("Analytics overview error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch analytics overview"
        });
    }
}
async function getSeverityDistribution(req, res) {
    try {
        const distribution = await analyticsService.getSeverityDistribution();

        res.status(200).json({
            success: true,
            data: distribution
        });

    } catch (error) {
        console.error("Severity distribution error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch severity distribution"
        });
    }
}
async function getYearlyTrend(req, res) {
    try {
        const trend = await analyticsService.getYearlyTrend();

        res.status(200).json({
            success: true,
            data: trend
        });

    } catch (error) {
        console.error("Yearly trend error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch yearly accident trend"
        });
    }
}
async function getMonthlyTrend(req, res) {
    try {
        const trend = await analyticsService.getMonthlyTrend();

        res.status(200).json({
            success: true,
            data: trend
        });

    } catch (error) {
        console.error("Monthly trend error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch monthly accident trend"
        });
    }
}
async function getHourlyTrend(req, res) {
    try {
        const trend = await analyticsService.getHourlyTrend();

        res.status(200).json({
            success: true,
            data: trend
        });

    } catch (error) {
        console.error("Hourly trend error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch hourly accident trend"
        });
    }
}
async function getDistrictAnalysis(req, res) {
    try {
        const districts = await analyticsService.getDistrictAnalysis();

        res.status(200).json({
            success: true,
            count: districts.length,
            data: districts
        });

    } catch (error) {
        console.error("District analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch district analysis"
        });
    }
}
async function getPoliceForceAnalysis(req, res) {
    try {
        const policeForces = await analyticsService.getPoliceForceAnalysis();

        res.status(200).json({
            success: true,
            count: policeForces.length,
            data: policeForces
        });

    } catch (error) {
        console.error("Police force analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch police force analysis"
        });
    }
}
async function getRoadTypeAnalysis(req, res) {
    try {
        const roadTypes = await analyticsService.getRoadTypeAnalysis();

        res.status(200).json({
            success: true,
            count: roadTypes.length,
            data: roadTypes
        });

    } catch (error) {
        console.error("Road type analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch road type analysis"
        });
    }
}
async function getSpeedLimitAnalysis(req, res) {
    try {
        const speedLimits = await analyticsService.getSpeedLimitAnalysis();

        res.status(200).json({
            success: true,
            count: speedLimits.length,
            data: speedLimits
        });

    } catch (error) {
        console.error("Speed limit analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch speed limit analysis"
        });
    }
}
async function getUrbanRuralAnalysis(req, res) {
    try {
        const urbanRuralData = await analyticsService.getUrbanRuralAnalysis();

        res.status(200).json({
            success: true,
            count: urbanRuralData.length,
            data: urbanRuralData
        });

    } catch (error) {
        console.error("Urban/Rural analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch urban/rural analysis"
        });
    }
}
async function getJunctionAnalysis(req, res) {
    try {
        const junctionData = await analyticsService.getJunctionAnalysis();

        res.status(200).json({
            success: true,
            count: junctionData.length,
            data: junctionData
        });

    } catch (error) {
        console.error("Junction analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch junction analysis"
        });
    }
}
async function getWeatherAnalysis(req, res) {
    try {
        const weatherData = await analyticsService.getWeatherAnalysis();

        res.status(200).json({
            success: true,
            count: weatherData.length,
            data: weatherData
        });

    } catch (error) {
        console.error("Weather analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch weather analysis"
        });
    }
}
async function getLightConditionsAnalysis(req, res) {
    try {
        const lightData = await analyticsService.getLightConditionsAnalysis();

        res.status(200).json({
            success: true,
            count: lightData.length,
            data: lightData
        });

    } catch (error) {
        console.error("Light conditions analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch light conditions analysis"
        });
    }
}
async function getRoadSurfaceAnalysis(req, res) {
    try {
        const data = await analyticsService.getRoadSurfaceAnalysis();

        res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {
        console.error("Road Surface Analysis Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch road surface analysis",
            error: error.message
        });
    }
}
async function getInvestigationHotspotAnalytics(req, res) {
    try {
        const {gridLat, gridLng} = req.params;

        const analytics = await analyticsService.getInvestigationHotspotAnalytics(
            gridLat,
            gridLng
        );

        if (!analytics) {
            return res.status(404).json({
                success: false,
                message: "Hotspot analytics not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: analytics
        });

    } catch (error) {
        console.error("Error fetching investigation hotspot analytics:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch investigation hotspot analytics"
        });
    }
}
async function getInvestigationAccidentTrend(req, res) {
    try {
        const {gridLat, gridLng} = req.params;

        const trend = await analyticsService.getInvestigationAccidentTrend(
            gridLat,
            gridLng
        );

        return res.status(200).json({
            success: true,
            count: trend.length,
            data: trend
        });

    } catch (error) {
        console.error("Error fetching investigation accident trend:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch investigation accident trend"
        });
    }
}
module.exports = {
    getOverview,
    getSeverityDistribution,
    getYearlyTrend,
    getMonthlyTrend,
    getHourlyTrend,
    getDistrictAnalysis,
    getPoliceForceAnalysis,
    getRoadTypeAnalysis,
    getSpeedLimitAnalysis,
    getUrbanRuralAnalysis,
    getJunctionAnalysis,
    getWeatherAnalysis,
    getLightConditionsAnalysis,
    getRoadSurfaceAnalysis,
    getInvestigationHotspotAnalytics,
    getInvestigationAccidentTrend
};