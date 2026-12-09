
const express = require("express");
const path = require("path");
const helmet = require("helmet");
require("dotenv").config();

const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

// ===============================
// MIDDLEWARE
// ===============================

// Security headers
app.use(helmet());

// Parse JSON requests
app.use(express.json({ limit: "20kb" }));

// Parse form data
app.use(express.urlencoded({ extended: true }));

// Serve frontend files
app.use(express.static(path.join(__dirname, "../public")));

// ===============================
// HEALTH CHECK
// ===============================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "PixelGrow API is running",
    });
});

// ===============================
// ENQUIRY API
// NO RATE LIMIT
// UNLIMITED APPLICATION-LEVEL SUBMISSIONS
// ===============================

app.post("/api/enquiries", async (req, res) => {
    try {
        const {
            fullName,
            mobile,
            email,
            service,
            message
        } = req.body;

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
                message: "Please enter valid details."
            });
        }

        // Clean input
        const cleanFullName = String(fullName).trim();
        const cleanMobile = String(mobile).trim();
        const cleanEmail = String(email).trim();
        const cleanService = String(service).trim();
        const cleanMessage = String(message).trim();

        // Validate empty values
        if (
            !cleanFullName ||
            !cleanMobile ||
            !cleanEmail ||
            !cleanService ||
            !cleanMessage
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required."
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

        // Insert enquiry into PostgreSQL
        const result = await pool.query(
            `INSERT INTO leads
            (full_name, mobile, email, service, message)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id`,
            [
                cleanFullName,
                cleanMobile,
                cleanEmail,
                cleanService,
                cleanMessage
            ]
        );

        // Success response
        return res.status(201).json({
            success: true,
            message: "Your enquiry has been submitted successfully!",
            enquiryId: result.rows[0].id
        });

    } catch (error) {
        console.error("Enquiry submission error:", error);

        return res.status(500).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
});

// ===============================
// 404 HANDLER
// ===============================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// ===============================
// GLOBAL ERROR HANDLER
// ===============================

app.use((err, req, res, next) => {
    console.error("Server error:", err);

    res.status(500).json({
        success: false,
        message: "Internal server error."
    });
});

// ===============================
// START SERVER
// ===============================

async function startServer() {
    try {
        // Check database connection
        await pool.query("SELECT 1");

        console.log("PostgreSQL database connected successfully");

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`PixelGrow server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Database connection failed:", error);
        process.exit(1);
    }
}

startServer();
