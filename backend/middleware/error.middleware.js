function notFound(req, res) {
    res.status(404).json({success: false, message: "Not found."});
}

function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);
    let status = error.status || error.statusCode || 500;
    let message = error.message;
    if (error.code === "ER_NO_SUCH_TABLE") {
        status = 503;
        message = "A database table is missing. Run: npm run setup, npm run calibrate, npm run score.";
    } else if (status >= 500 && status !== 503) {
        console.error(error);
        message = "Something went wrong on the server. Check the server log.";
    }
    res.status(status).json({success: false, message});
}

module.exports = {notFound, errorHandler};
