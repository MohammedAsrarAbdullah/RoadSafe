const hotspotsService = require("../services/hotspots.service");

async function getHotspotsByFrequency(req, res) {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const minAccidents = parseInt(req.query.minAccidents) || 10;

        const data = await hotspotsService.getHotspotsByFrequency(
            limit,
            minAccidents
        );

        res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {
        console.error("Hotspot Frequency Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch accident hotspots",
            error: error.message
        });
    }
}
async function getHotspotsBySeverity(req, res) {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const minAccidents = parseInt(req.query.minAccidents) || 50;

        const data = await hotspotsService.getHotspotsBySeverity(
            limit,
            minAccidents
        );

        res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {
        console.error("Hotspot Severity Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch severity hotspots",
            error: error.message
        });
    }
}
async function getHotspotsByCasualties(req, res) {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const minAccidents = parseInt(req.query.minAccidents) || 10;

        const data = await hotspotsService.getHotspotsByCasualties(
            limit,
            minAccidents
        );

        res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {
        console.error("Hotspot Casualties Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch casualty hotspots",
            error: error.message
        });
    }
}
async function getHotspots(req, res) {
    try {
        const mode = req.query.mode || "frequency";

        const zoom = req.query.zoom !== undefined
            ? Number(req.query.zoom)
            : 6;

        // Zoom-based configuration
        let zoomConfig;

        if (zoom <= 5) {
            zoomConfig = {
                limit: 100,
                minAccidents: 100
            };
        } else if (zoom <= 8) {
            zoomConfig = {
                limit: 200,
                minAccidents: 50
            };
        } else if (zoom <= 11) {
            zoomConfig = {
                limit: 500,
                minAccidents: 20
            };
        } else if (zoom <= 14) {
            zoomConfig = {
                limit: 750,
                minAccidents: 10
            };
        } else {
            zoomConfig = {
                limit: 1000,
                minAccidents: 5
            };
        }

        // Allow frontend to override zoom-based defaults
        const limit = Number(
            req.query.limit ?? zoomConfig.limit
        );

        const minAccidents = Number(
            req.query.minAccidents ?? zoomConfig.minAccidents
        );

        // Geographic bounds
        const bounds = {
            minLat: req.query.minLat !== undefined
                ? Number(req.query.minLat)
                : null,

            maxLat: req.query.maxLat !== undefined
                ? Number(req.query.maxLat)
                : null,

            minLng: req.query.minLng !== undefined
                ? Number(req.query.minLng)
                : null,

            maxLng: req.query.maxLng !== undefined
                ? Number(req.query.maxLng)
                : null
        };
        const boundsProvided = [
            req.query.minLat,
            req.query.maxLat,
            req.query.minLng,
            req.query.maxLng
        ].some(value => value !== undefined);

        if (boundsProvided) {
            const {minLat, maxLat, minLng, maxLng} = bounds;

            // All four bounds must be provided
            if (
                minLat === null ||
                maxLat === null ||
                minLng === null ||
                maxLng === null
            ) {
                return res.status(400).json({
                    success: false,
                    message: "All four geographic bounds must be provided."
                });
            }

            // Check numeric values
            if (
                !Number.isFinite(minLat) ||
                !Number.isFinite(maxLat) ||
                !Number.isFinite(minLng) ||
                !Number.isFinite(maxLng)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Geographic bounds must be valid numbers."
                });
            }

            // Latitude range
            if (minLat < -90 || maxLat > 90) {
                return res.status(400).json({
                    success: false,
                    message: "Latitude must be between -90 and 90."
                });
            }

            // Longitude range
            if (minLng < -180 || maxLng > 180) {
                return res.status(400).json({
                    success: false,
                    message: "Longitude must be between -180 and 180."
                });
            }

            // Bounds ordering
            if (minLat >= maxLat) {
                return res.status(400).json({
                    success: false,
                    message: "minLat must be less than maxLat."
                });
            }

            if (minLng >= maxLng) {
                return res.status(400).json({
                    success: false,
                    message: "minLng must be less than maxLng."
                });
            }
        }
        let data;

        // Validate limit
        if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
            return res.status(400).json({
                success: false,
                message: "limit must be an integer between 1 and 1000"
            });
        }

        // Validate minimum accidents
        if (
            !Number.isInteger(minAccidents) ||
            minAccidents < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "minAccidents must be a positive integer"
            });
        }

        // Validate zoom
        if (!Number.isFinite(zoom) || zoom < 0 || zoom > 20) {
            return res.status(400).json({
                success: false,
                message: "zoom must be between 0 and 20"
            });
        }

        // Select hotspot ranking mode
        switch (mode) {
            case "frequency":
                data = await hotspotsService.getHotspotsByFrequency(
                    limit,
                    minAccidents,
                    bounds
                );
                break;

            case "severity":
                data = await hotspotsService.getHotspotsBySeverity(
                    limit,
                    minAccidents,
                    bounds
                );
                break;

            case "casualties":
                data = await hotspotsService.getHotspotsByCasualties(
                    limit,
                    minAccidents,
                    bounds
                );
                break;

            default:
                return res.status(400).json({
                    success: false,
                    message: "Invalid hotspot mode",
                    supportedModes: [
                        "frequency",
                        "severity",
                        "casualties"
                    ]
                });
        }

        res.status(200).json({
            success: true,
            mode,
            zoom,
            limit,
            minAccidents,
            count: data.length,
            data
        });

    } catch (error) {
        console.error("Hotspot Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch hotspots",
            error: error.message
        });
    }
}
module.exports = {
    getHotspotsByFrequency,
    getHotspotsBySeverity,
    getHotspotsByCasualties,
    getHotspots
};