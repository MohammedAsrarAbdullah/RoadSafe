const interventionService = require("../services/intervention.service");

async function createAction(req, res) {
    try {
        const {
            investigation_id,
            recommendation_id,
            action_title,
            description,
            responsible_department,
            priority,
            target_date
        } = req.body;

        // Validate required fields
        if (!investigation_id || !action_title) {
            return res.status(400).json({
                success: false,
                message: "Investigation ID and action title are required."
            });
        }

        const result = await interventionService.createAction({
            investigation_id,
            recommendation_id,
            action_title,
            description,
            responsible_department,
            priority,
            target_date
        });

        return res.status(201).json({
            success: true,
            message: "Action created successfully.",
            data: result
        });

    } catch (error) {
        console.error("Create Action Error:", error);

        if (
            error.message === "Investigation not found." ||
            error.message === "Actions can only be created for approved investigations." ||
            error.message === "Recommendation not found." ||
            error.message === "Recommendation does not belong to this investigation."
        ) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create action."
        });
    }
}
async function getActionsByInvestigation(req, res) {
    try {
        const {investigationId} = req.params;

        // Validate investigation ID
        if (
            !Number.isInteger(Number(investigationId)) ||
            Number(investigationId) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid investigation ID."
            });
        }

        const actions = await interventionService.getActionsByInvestigation(
            Number(investigationId)
        );

        return res.status(200).json({
            success: true,
            count: actions.length,
            data: actions
        });

    } catch (error) {
        console.error("Get Actions Error:", error);

        if (error.message === "Investigation not found.") {
            return res.status(404).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to fetch actions."
        });
    }
}
async function updateActionStatus(req, res) {
    try {
        const {actionId} = req.params;
        const {status, admin_comments} = req.body;

        // Validate action ID
        if (
            !Number.isInteger(Number(actionId)) ||
            Number(actionId) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid action ID."
            });
        }

        // Validate status
        const allowedStatuses = [
            "pending",
            "in_progress",
            "completed",
            "cancelled"
        ];

        if (!status || !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status."
            });
        }

        const result = await interventionService.updateActionStatus(
            Number(actionId),
            status,
            admin_comments
        );

        return res.status(200).json({
            success: true,
            message: "Action status updated successfully.",
            data: result
        });

    } catch (error) {
        console.error("Update Action Status Error:", error);

        if (
            error.message === "Action not found." ||
            error.message === "Invalid action status." ||
            error.message === "Cancelled actions cannot be updated." ||
            error.message === "Completed actions cannot be reopened."
        ) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update action status."
        });
    }
}
module.exports = {
    createAction,
    getActionsByInvestigation,
    updateActionStatus
};