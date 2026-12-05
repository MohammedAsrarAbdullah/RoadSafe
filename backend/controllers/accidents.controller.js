const db = require("../config/db");

const getAllAccidents = async (req, res) => {
    try {
        const [accidents] = await db.execute(
            "SELECT * FROM accidents LIMIT 100"
        );

        res.status(200).json({
            success: true,
            count: accidents.length,
            data: accidents
        });

    } catch (error) {
        console.error("Error fetching accidents:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch accidents"
        });
    }
};

module.exports = {
    getAllAccidents
};