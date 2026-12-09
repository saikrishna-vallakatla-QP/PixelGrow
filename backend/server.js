
const express = require("express");
const path = require("path");
const helmet = require("helmet");
require("dotenv").config();

const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

// =====================================
// MIDDLEWARE
// =====================================

app.use(helmet());

app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, "../public")));

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                current_database() AS database,
                current_schema() AS schema,
                to_regclass('public.leads') AS leads_table
        `);

        res.status(200).json({
            success: true,
            message: "PixelGrow API is running",
            database: result.rows[0].database,
            schema: result.rows[0].schema,
            leadsTable: result.rows[0].leads_table
        });

    } catch (error) {
        console.error("Health check error:", error.message);

        res.status(500).json({
            success: false,
            message: "Database health check failed"
        });
    }
});

// =====================================
// DATABASE DIAGNOSTIC
// =====================================

app.get("/api/db-check", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                current_database() AS database,
                current_user AS username,
                current_schema() AS schema,
                current_setting('search_path') AS search_path,
                to_regclass('public.leads') AS leads_table,
                inet_server_addr()::text AS server_address,
                inet_server_port() AS server_port
        `);

        res.status(200).json({
            success: true,
            message: "Database diagnostic completed",
            databaseDetails: result.rows[0]
        });

    } catch (error) {
        console.error("Database diagnostic error:", error.message);

        res.status(500).json({
            success: false,
            message: "Database diagnostic failed"
        });
    }
});

// =====================================
// ENQUIRY API
// NO APPLICATION RATE LIMIT
// =====================================

app.post("/api/enquiries", async (req, res) => {
    try {
        const {
            fullName,
            mobile,
            email,
            service,
            message
        } = req.body || {};

        // Validate required fields
        if (
            !fullName ||
            !mobile ||
            !email ||
            !service ||
            !message
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required."
            });
        }

        // Clean input
        const cleanFullName = String(fullName).trim();
        const cleanMobile = String(mobile).trim();
        const cleanEmail = String(email).trim();
        const cleanService = String(service).trim();
        const cleanMessage = String(message).trim();

        if (
            !cleanFullName ||
            !cleanMobile ||
            !cleanEmail ||
            !cleanService ||
            !cleanMessage
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter valid details."
            });
        }

        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        // Verify table exists in the connected database
        const tableCheck = await pool.query(`
            SELECT to_regclass('public.leads') AS table_name
        `);

        if (!tableCheck.rows[0].table_name) {
            console.error(
                "Leads table missing in connected database:",
                tableCheck.rows[0]
            );

            return res.status(500).json({
                success: false,
                message: "Leads table not found in the connected database."
            });
        }

        // Save enquiry in PostgreSQL
        const result = await pool.query(
            `INSERT INTO public.leads
                (full_name, mobile, email, service, message, status)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id`,
            [
                cleanFullName,
                cleanMobile,
                cleanEmail,
                cleanService,
                cleanMessage,
                "new"
            ]
        );

        console.log(
            "New enquiry saved successfully. ID:",
            result.rows[0].id
        );

        return res.status(201).json({
            success: true,
            message: "Your enquiry has been submitted successfully!",
            enquiryId: result.rows[0].id
        });

    } catch (error) {
        console.error("Enquiry submission error:", {
            message: error.message,
            code: error.code,
            detail: error.detail
        });

        return res.status(500).json({
            success: false,
            message: "Unable to submit your enquiry. Please try again."
        });
    }
});

// =====================================
// 404 HANDLER
// =====================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// =====================================
// GLOBAL ERROR HANDLER
// =====================================

app.use((err, req, res, next) => {
    console.error("Server error:", err.message);

    res.status(500).json({
        success: false,
        message: "Internal server error."
    });
});

// =====================================
// START SERVER
// =====================================

async function startServer() {
    try {
        const result = await pool.query(`
            SELECT
                current_database() AS database,
                current_schema() AS schema,
                to_regclass('public.leads') AS leads_table
        `);

        console.log("=================================");
        console.log("       PIXELGROW SERVER");
        console.log("=================================");

        console.log("Database:", result.rows[0].database);
        console.log("Schema:", result.rows[0].schema);
        console.log("Leads table:", result.rows[0].leads_table);

        console.log("Database: Connected");

        app.listen(PORT, "0.0.0.0", () => {
            console.log(
                `PixelGrow server running on port ${PORT}`
            );
        });

    } catch (error) {
        console.error(
            "Database connection failed:",
            error.message
        );

        process.exit(1);
    }
}

startServer();
