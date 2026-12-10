
const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
require("dotenv").config();

const app = express();

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// PostgreSQL connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    },
    connectionTimeoutMillis: 10000
});

// Check database connection
pool.on("connect", () => {
    console.log("PostgreSQL connected successfully");
});

pool.on("error", (err) => {
    console.error("Unexpected database error:", err.message);
});

// Create leads table automatically
async function initializeDatabase() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS public.leads (
                id SERIAL PRIMARY KEY,
                full_name VARCHAR(255) NOT NULL,
                mobile VARCHAR(20) NOT NULL,
                email VARCHAR(255) NOT NULL,
                service VARCHAR(255),
                message TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        console.log("Leads table verified successfully");

    } catch (error) {
        console.error("Database initialization failed:", error.message);
        throw error;
    }
}

// Health check
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "PixelGrow API is running"
    });
});

// Database diagnostic
app.get("/api/db-check", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                current_database() AS database,
                current_user AS username,
                current_schema() AS schema,
                inet_server_addr() AS server_address,
                inet_server_port() AS server_port,
                to_regclass('public.leads') AS leads_table
        `);

        res.json({
            success: true,
            message: "Database diagnostic completed",
            databaseDetails: result.rows[0]
        });

    } catch (error) {
        console.error("Database check error:", error);

        res.status(500).json({
            success: false,
            message: "Database diagnostic failed",
            error: error.message
        });
    }
});

// Submit customer lead
app.post("/api/leads", async (req, res) => {

    const {
        full_name,
        fullName,
        mobile,
        email,
        service,
        message
    } = req.body;

    const customerName = full_name || fullName;

    // Validate required fields
    if (
        !customerName ||
        !mobile ||
        !email
    ) {
        return res.status(400).json({
            success: false,
            message: "Please enter valid details."
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO public.leads
            (full_name, mobile, email, service, message)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *`,
            [
                customerName.trim(),
                String(mobile).trim(),
                email.trim(),
                service || "",
                message || ""
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Your enquiry has been submitted successfully!",
            lead: result.rows[0]
        });

    } catch (error) {
        console.error("Lead submission error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit your enquiry.",
            error: error.message
        });
    }
});

// Get all leads
app.get("/api/leads", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT * FROM public.leads ORDER BY created_at DESC`
        );

        res.json({
            success: true,
            total: result.rowCount,
            leads: result.rows
        });

    } catch (error) {
        console.error("Fetch leads error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch leads.",
            error: error.message
        });
    }
});

// Start server after database initialization
async function startServer() {
    try {
        await initializeDatabase();

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`PixelGrow API running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();
