// Investigation workflow: draft -> submitted -> approved | returned -> draft
const {query, HttpError} = require("../utils/sql");
const db = require("../config/db");
const ranking = require("./ranking.service");

const EDITABLE = ["draft", "returned"];
const MAX_PHOTOS = 12;

const SELECT = `SELECT i.id, i.officer_id, u.name AS officer_name, i.district, i.location_type,
    i.location_key, i.location_label, i.road_or_junction, i.hotspot_grid_lat, i.hotspot_grid_lng,
    i.visit_date, i.observations, i.proposed_actions, i.status, i.admin_comments, i.assigned_by,
    i.submitted_at, i.reviewed_at, v.name AS reviewer_name, i.created_at, i.updated_at
    FROM investigations i
    LEFT JOIN users u ON u.id = i.officer_id
    LEFT JOIN users v ON v.id = i.reviewed_by`;

// Officers only see their own investigations; the admin sees all
function assertAccess(investigation, user) {
    if (user.role !== "admin" && investigation.officer_id !== user.id) {
        throw new HttpError(403, "This investigation belongs to another officer.");
    }
}

async function find(id, user) {
    const [row] = await query(`${SELECT} WHERE i.id = ?`, [id]);
    if (!row) throw new HttpError(404, "Investigation not found.");
    assertAccess(row, user);
    return row;
}

// Only the assigned officer may change a draft or returned investigation
async function findEditable(id, user) {
    const row = await find(id, user);
    if (row.officer_id !== user.id) {
        throw new HttpError(403, "Only the assigned officer can edit this investigation.");
    }
    if (!EDITABLE.includes(row.status)) {
        throw new HttpError(409, row.status === "approved"
            ? "Approved reports are locked."
            : "This investigation is waiting for review and cannot be edited.");
    }
    return row;
}

async function list(user, {status, district} = {}) {
    const where = ["1 = 1"];
    const params = [];
    if (user.role !== "admin") {where.push("i.officer_id = ?"); params.push(user.id);}
    if (status) {where.push("i.status = ?"); params.push(status);}
    if (district) {where.push("i.district = ?"); params.push(district);}
    return query(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY i.updated_at DESC LIMIT 200`, params);
}

async function resolveTarget({location_type, location_key, district}) {
    if (location_type === "district") {
        const name = location_key || district;
        const [row] = await query("SELECT 1 AS ok FROM accidents WHERE district = ? LIMIT 1", [name || ""]);
        if (!row) throw new HttpError(400, "Choose a district that exists in the accident data.");
        return {type: "district", key: name, district: name, label: name};
    }
    if (["road", "junction"].includes(location_type)) {
        const location = await ranking.find(location_type, location_key);
        if (!location) throw new HttpError(400, "The selected road or junction was not found.");
        return {type: location_type, key: location_key, district: location.district, label: location.label};
    }
    throw new HttpError(400, "Choose a district, road or junction.");
}

async function create(user, data) {
    const target = await resolveTarget(data);
    let officerId = user.id;
    let assignedBy = null;
    if (user.role === "admin") {
        const [officer] = await query("SELECT id FROM users WHERE id = ? AND role = 'officer'",
            [Number(data.officer_id) || 0]);
        if (!officer) throw new HttpError(400, "Choose the officer to assign.");
        officerId = officer.id;
        assignedBy = user.id;
    }
    const result = await query(
        `INSERT INTO investigations (officer_id, district, location_type, location_key,
            location_label, road_or_junction, assigned_by, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'draft')`,
        [officerId, target.district, target.type, target.key, target.label,
            target.type === "district" ? null : target.label, assignedBy]);
    return {id: result.insertId, status: "draft"};
}

// Conditional updates stop two requests from changing the same status twice
async function transition(id, fromStatuses, sql, params) {
    const result = await query(
        `UPDATE investigations SET ${sql} WHERE id = ? AND status IN (?)`, [...params, id, fromStatuses]);
    if (!result.affectedRows) {
        throw new HttpError(409, "The investigation status changed. Reload the page.");
    }
}

async function update(id, user, fields) {
    await findEditable(id, user);
    await transition(id, EDITABLE,
        "visit_date = ?, observations = ?, proposed_actions = ?, status = 'draft'",
        [fields.visit_date, fields.observations, fields.proposed_actions]);
    return {id, status: "draft"};
}

async function submit(id, user, buildSnapshot) {
    const row = await findEditable(id, user);
    const missing = [];
    if (!row.visit_date) missing.push("visit date");
    if (!row.observations) missing.push("observations");
    if (!row.proposed_actions) missing.push("proposed actions");
    if (missing.length) throw new HttpError(400, `Save these before submitting: ${missing.join(", ")}.`);
    const [pending] = await query(
        "SELECT COUNT(*) AS n FROM safety_suggestions WHERE investigation_id = ? AND decision = 'pending'", [id]);
    if (pending.n) {
        throw new HttpError(400, `Review the ${pending.n} pending suggestion(s) before submitting.`);
    }
    // Freeze the figures the admin will review
    const snapshot = await buildSnapshot(id, user);
    await transition(id, EDITABLE,
        "status = 'submitted', submitted_at = NOW(), reviewed_at = NULL, reviewed_by = NULL, report_snapshot = ?",
        [JSON.stringify(snapshot)]);
    return {id, status: "submitted"};
}

async function review(id, user, decision, comments) {
    await find(id, user);
    if (!["approved", "returned"].includes(decision)) {
        throw new HttpError(400, "Decision must be 'approved' or 'returned'.");
    }
    if (decision === "returned" && !comments) {
        throw new HttpError(400, "Comments are required when returning an investigation.");
    }
    await transition(id, ["submitted"],
        "status = ?, admin_comments = ?, reviewed_by = ?, reviewed_at = NOW()",
        [decision, comments, user.id]);
    return {id, status: decision, admin_comments: comments};
}

async function photos(id) {
    const rows = await query(`SELECT id, file_path, photo_data IS NOT NULL AS stored_in_db, caption, uploaded_at
                  FROM investigation_photos WHERE investigation_id = ? ORDER BY uploaded_at, id`, [id]);
    return rows.map(row => ({id: row.id, caption: row.caption, uploaded_at: row.uploaded_at,
        file_path: row.stored_in_db ? `/api/investigations/${id}/photos/${row.id}` : row.file_path}));
}

async function photo(id, photoId, user) {
    await find(id, user);
    const [row] = await query(`SELECT mime_type, photo_data FROM investigation_photos WHERE id = ? AND investigation_id = ?`, [photoId, id]);
    if (!row || !row.photo_data) throw new HttpError(404, "Photo not found.");
    return row;
}

// Checks the file's first bytes, not just the declared content type
function imageType(buffer) {
    if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
    if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
    if (buffer.length > 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "webp";
    return null;
}

async function addPhoto(id, user, buffer, caption) {
    await findEditable(id, user);
    const type = Buffer.isBuffer(buffer) && imageType(buffer);
    if (!type) throw new HttpError(400, "Upload a JPEG, PNG or WebP image (up to 8 MB).");
    if ((await photos(id)).length >= MAX_PHOTOS) {
        throw new HttpError(400, `A report can hold up to ${MAX_PHOTOS} photos.`);
    }
    const mimeType = type === "jpg" ? "image/jpeg" : type === "png" ? "image/png" : "image/webp";
    const result = await query(
        "INSERT INTO investigation_photos (investigation_id, mime_type, photo_data, caption) VALUES (?, ?, ?, ?)",
        [id, mimeType, buffer, caption]);
    return {id: result.insertId, file_path: `/api/investigations/${id}/photos/${result.insertId}`, caption};
}

async function deletePhoto(id, photoId, user) {
    await findEditable(id, user);
    const [photo] = await query("SELECT id FROM investigation_photos WHERE id = ? AND investigation_id = ?", [photoId, id]);
    if (!photo) throw new HttpError(404, "Photo not found.");
    await query("DELETE FROM investigation_photos WHERE id = ?", [photoId]);
}

async function remove(id, user) {
    const row = await find(id, user);
    if (row.officer_id !== user.id) throw new HttpError(403, "Only the assigned officer can delete this investigation.");
    if (!EDITABLE.includes(row.status)) throw new HttpError(409, "Only draft or returned investigations can be deleted.");
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        // Delete dependent rows first. The parent table uses `id`, while child
        // tables use `investigation_id` (as defined by the existing MySQL schema).
        for (const table of [
            "intervention_actions",
            "safety_suggestions",
            "investigation_recommendations",
            "investigation_photos"
        ]) {
            await connection.execute(`DELETE FROM ${table} WHERE investigation_id = ?`, [id]);
        }
        await connection.execute("DELETE FROM investigations WHERE id = ?", [id]);
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally { connection.release(); }
    return {id, deleted: true};
}

module.exports = {find, findEditable, list, create, update, submit, review, photos, photo, addPhoto, deletePhoto, remove};
