require("dotenv").config();

const app = require("./app");
const db = require("./config/db");

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        // Test MySQL connection
        const connection = await db.getConnection();

        console.log("✅ MySQL connected successfully!");

        connection.release();

        // Start Express server
        app.listen(PORT, () => {
            console.log(`🚀 RoadSafe AI server running on http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error("❌ Database connection failed:");
        console.error(error.message);
        process.exit(1);
    }
}

startServer();