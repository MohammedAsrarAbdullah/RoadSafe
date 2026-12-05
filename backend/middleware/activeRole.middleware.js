// Demo role switching: the browser sends the chosen user's id in X-User-Id.
// This is NOT authentication. Add real login before using it outside a demo.
const {query, HttpError} = require("../utils/sql");

async function attachUser(req, res, next) {
    const id = Number(req.get("X-User-Id"));
    if (!Number.isInteger(id) || id <= 0) return next();
    const [user] = await query("SELECT id, name, role, assigned_district FROM users WHERE id = ?", [id]);
    req.user = user ? {...user, role: String(user.role).toLowerCase()} : undefined;
    next();
}

function requireUser(req, res, next) {
    if (!req.user) return next(new HttpError(401, "Choose a user from the role switcher first."));
    next();
}

const requireRole = role => (req, res, next) => {
    if (!req.user) return next(new HttpError(401, "Choose a user from the role switcher first."));
    if (req.user.role !== role) return next(new HttpError(403, `Only the ${role} can do this.`));
    next();
};

module.exports = {attachUser, requireUser, requireRole};
