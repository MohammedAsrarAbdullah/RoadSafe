
const mysql = require("mysql2/promise");
const fs = require("fs");
require("dotenv").config();

let sslConfig;

if (process.env.DB_SSL === "true") {
    const caCertificate =
        process.env.DB_SSL_CA ||
        (process.env.DB_SSL_CA_PATH
            ? fs.readFileSync(process.env.DB_SSL_CA_PATH, "utf8")
            : null);

    if (!caCertificate) {
        throw new Error("TiDB SSL enabled, but CA certificate is missing.");
    }

    sslConfig = {
        ca: caCertificate.replace(/\\n/g, "\n"),
        rejectUnauthorized: true
    };
}

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    ssl: sslConfig,

    waitForConnections: true,
    connectionLimit: 5,
    maxIdle: 2,
    idleTimeout: 60000,
    queueLimit: 0,

    connectTimeout: 20000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,

    decimalNumbers: true,
    dateStrings: ["DATE"]
});

module.exports = pool;
