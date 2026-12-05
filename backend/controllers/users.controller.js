const db = require("../config/db");

const getAllUsers = async (req, res) => {
    try {
        const [users] = await db.execute(
            "SELECT id, name, role, assigned_district, created_at FROM users"
        );

        res.status(200).json({
            success: true,
            count: users.length,
            data: users
        });

    } catch (error) {
        console.error("Error fetching users:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch users"
        });
    }
};

module.exports = {
    getAllUsers
};