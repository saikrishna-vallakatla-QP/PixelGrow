
const express = require("express");
const path = require("path");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());

// Parse JSON requests
app.use(express.json({ limit: "20kb" }));

// Serve frontend files
app.use(express.static(path.join(__dirname, "../public")));

// Enquiry rate limiter
const enquiryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res) => {
        return res.status(429).json({
            success: false,
            message: "Too many requests. Please try again after 15 minutes."
        });
    }
});

// Health check API
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "PixelGrow backend is running!"
    });
});

// Submit customer enquiry
app.post("/api/enquiries", enquiryLimiter, async (req, res) => {
    const { fullName, mobile, email, service, message } = req.body;

    // Validate required fields
    if (
        typeof fullName !== "string" ||
        typeof mobile !== "string" ||
        typeof email !== "string" ||
        typeof service !== "string" ||
        typeof message !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "Please enter all required details."
        });
    }

    // Validate input
    if (
        fullName.trim().length < 2 ||
        fullName.length > 100 ||
        !/^\+?[0-9\s()-]{7,20}$/.test(mobile.trim()) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        email.length > 255 ||
        service.trim().length < 2 ||
        service.length > 100 ||
        message.trim().length < 10 ||
        message.length > 3000
    ) {
        return res.status(400).json({
            success: false,
            message: "Please enter valid details."
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO leads
            (full_name, mobile, email, service, message)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id`,
            [
                fullName.trim(),
                mobile.trim(),
                email.trim(),
                service.trim(),
                message.trim()
            ]
        );

        return res.status(201).json({
            success: true,
            enquiryId: result.rows[0].id,
            message: "Thank you! Your enquiry has been submitted successfully."
        });

    } catch (error) {
        console.error("Database error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to submit your enquiry. Please try again."
        });
    }
});

// Handle unknown API routes
app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// Handle server errors
app.use((err, req, res, next) => {
    console.error("Server error:", err.message);

    res.status(err.status || 500).json({
        success: false,
        message: "Something went wrong. Please try again."
    });
});

// Start server after checking database connection
async function startServer() {
    try {
        await pool.query("SELECT 1");

        app.listen(PORT, () => {
            console.log("=================================");
            console.log("       PIXELGROW SERVER");
            console.log("=================================");
            console.log(`Website: http://localhost:${PORT}`);
            console.log(`Health: http://localhost:${PORT}/api/health`);
            console.log("Database: Connected");
        });

    } catch (error) {
        console.error("Database connection failed:", error.message);
        process.exit(1);
    }
}

startServer();
