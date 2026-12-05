const pool = require("../config/db");

async function createAction(data) {
    const {
        investigation_id,
        recommendation_id,
        action_title,
        description,
        responsible_department,
        priority,
        target_date
    } = data;

    // 1. Check whether investigation exists and is approved
    const [investigations] = await pool.execute(
        `SELECT id, status
         FROM investigations
         WHERE id = ?`,
        [investigation_id]
    );

    if (investigations.length === 0) {
        throw new Error("Investigation not found.");
    }

    if (investigations[0].status !== "approved") {
        throw new Error("Actions can only be created for approved investigations.");
    }

    // 2. Validate recommendation if provided
    if (recommendation_id) {
        const [recommendations] = await pool.execute(
            `SELECT id, investigation_id
             FROM investigation_recommendations
             WHERE id = ?`,
            [recommendation_id]
        );

        if (recommendations.length === 0) {
            throw new Error("Recommendation not found.");
        }

        if (
            Number(recommendations[0].investigation_id) !==
            Number(investigation_id)
        ) {
            throw new Error(
                "Recommendation does not belong to this investigation."
            );
        }
    }

    // 3. Create action
    const [result] = await pool.execute(
        `INSERT INTO intervention_actions (
            investigation_id,
            recommendation_id,
            action_title,
            description,
            responsible_department,
            priority,
            target_date
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            investigation_id,
            recommendation_id || null,
            action_title,
            description || null,
            responsible_department || null,
            priority || "medium",
            target_date || null
        ]
    );

    // 4. Return created action
    return {
        id: result.insertId,
        investigation_id,
        recommendation_id: recommendation_id || null,
        action_title,
        description: description || null,
        responsible_department: responsible_department || null,
        priority: priority || "medium",
        status: "pending",
        target_date: target_date || null
    };
}
async function getActionsByInvestigation(investigationId) {

    // 1. Check whether investigation exists
    const [investigations] = await pool.execute(
        `SELECT id
         FROM investigations
         WHERE id = ?`,
        [investigationId]
    );

    if (investigations.length === 0) {
        throw new Error("Investigation not found.");
    }

    // 2. Fetch actions belonging to investigation
    const [actions] = await pool.execute(
        `SELECT
            ia.*,
            ir.intervention_type AS recommendation_type
         FROM intervention_actions ia
         LEFT JOIN investigation_recommendations ir
            ON ia.recommendation_id = ir.id
         WHERE ia.investigation_id = ?
         ORDER BY
            CASE ia.priority
                WHEN 'critical' THEN 1
                WHEN 'high' THEN 2
                WHEN 'medium' THEN 3
                WHEN 'low' THEN 4
            END,
            ia.created_at DESC`,
        [investigationId]
    );

    return actions;
}
async function updateActionStatus(actionId, newStatus, adminComments) {

    const allowedStatuses = [
        "pending",
        "in_progress",
        "completed",
        "cancelled"
    ];

    // 1. Validate requested status
    if (!allowedStatuses.includes(newStatus)) {
        throw new Error("Invalid action status.");
    }

    // 2. Find action
    const [rows] = await pool.execute(
        `SELECT id, status
         FROM intervention_actions
         WHERE id = ?`,
        [actionId]
    );

    if (rows.length === 0) {
        throw new Error("Action not found.");
    }

    const action = rows[0];

    // 3. Prevent changing cancelled actions
    if (action.status === "cancelled") {
        throw new Error("Cancelled actions cannot be updated.");
    }

    // 4. Prevent changing completed actions
    if (action.status === "completed" && newStatus !== "completed") {
        throw new Error("Completed actions cannot be reopened.");
    }

    // 5. Update status and completion timestamp
    let completedAt = null;

    if (newStatus === "completed") {
        completedAt = new Date();
    }

    await pool.execute(
        `UPDATE intervention_actions
         SET status = ?,
             completed_at = ?,
             admin_comments = COALESCE(?, admin_comments)
         WHERE id = ?`,
        [
            newStatus,
            completedAt,
            adminComments || null,
            actionId
        ]
    );

    // 6. Return updated information
    return {
        id: Number(actionId),
        previous_status: action.status,
        status: newStatus,
        completed_at: completedAt,
        admin_comments: adminComments || null
    };
}
module.exports = {
    createAction,
    getActionsByInvestigation,
    updateActionStatus
};