const path = require("path");
const fs = require("fs");
const dns = require("dns");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const dotenv = require("dotenv");

// Configure public DNS resolvers to prevent querySrv ECONNREFUSED in Node.js
try {
    dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1", "1.0.0.1"]);
} catch (dnsErr) {
    console.warn("Notice: Unable to set custom DNS servers, using default resolver:", dnsErr.message);
}

// Load environment variables reliably from backend/.env
dotenv.config({ path: path.join(__dirname, ".env") });

// Ensure uploads directory exists on server startup
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const diagnosisRoutes = require("./routes/diagnosisRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Serve uploaded plant images statically
app.use("/uploads", express.static(uploadsDir));

// Root route
app.get("/", (req, res) => {
    res.json({
        success: true,
        project: "AgriVision",
        message: "AgriVision backend is running!",
    });
});

// Health check route with real database status
app.get("/api/health", (req, res) => {
    const stateMap = {
        0: "disconnected",
        1: "connected",
        2: "connecting",
        3: "disconnecting",
    };
    const readyState = mongoose.connection.readyState;
    const isConnected = readyState === 1;

    const responsePayload = {
        success: isConnected,
        status: isConnected ? "healthy" : "unhealthy",
        service: "AgriVision API",
        database: {
            status: stateMap[readyState] || "unknown",
            readyState: readyState,
            dbName: mongoose.connection.name || null,
        },
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
    };

    return res.status(isConnected ? 200 : 503).json(responsePayload);
});

// Diagnosis History & Upload API Routes
app.use("/api/diagnoses", diagnosisRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Endpoint '${req.method} ${req.originalUrl}' not found.`,
    });
});

// Helper to sanitize connection strings before logging
function sanitizeError(error) {
    if (!error) return "";
    const msg = error.message || String(error);
    return msg.replace(/mongodb(\+srv)?:\/\/([^:]+):([^@]+)@/gi, "mongodb$1://$2:****@");
}

// Structured error reporting without exposing sensitive credentials
function handleConnectionError(error) {
    const sanitizedMsg = sanitizeError(error);
    console.error("==================================================");
    console.error("❌ MongoDB Connection Error Details:");
    console.error("--------------------------------------------------");

    if (!process.env.MONGODB_URI) {
        console.error("• Cause: Missing environment variable.");
        console.error("• Fix: Ensure MONGODB_URI is set in backend/.env.");
    } else if (
        error.code === "ECONNREFUSED" ||
        sanitizedMsg.includes("querySrv") ||
        sanitizedMsg.includes("ENOTFOUND") ||
        sanitizedMsg.includes("EAI_AGAIN")
    ) {
        console.error("• Cause: DNS lookup failure (SRV/hostname resolution failed).");
        console.error("• Details:", sanitizedMsg);
        console.error("• Fix: Check internet connectivity. Ensure public DNS (8.8.8.8, 1.1.1.1) is reachable.");
    } else if (
        error.code === 8000 ||
        error.codeName === "AtlasError" ||
        sanitizedMsg.toLowerCase().includes("bad auth") ||
        sanitizedMsg.toLowerCase().includes("authentication failed")
    ) {
        console.error("• Cause: Authentication failed (invalid credentials).");
        console.error("• Fix: In MongoDB Atlas > Database Access, verify username and password.");
        console.error("       If your password contains special characters, ensure they are URL-encoded.");
    } else if (
        error.name === "MongooseServerSelectionError" ||
        sanitizedMsg.includes("Server selection timed out")
    ) {
        console.error("• Cause: Cluster connection timed out.");
        console.error("• Details:", sanitizedMsg);
        console.error("• Fix: In MongoDB Atlas > Network Access, verify your IP address is whitelisted");
        console.error("       (e.g., 0.0.0.0/0 for development access).");
    } else {
        console.error("• Cause: Unexpected connection error.");
        console.error("• Details:", sanitizedMsg);
    }
    console.error("==================================================");
}

async function startServer() {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI is missing in .env");
        }

        console.log("Connecting to MongoDB Atlas...");

        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 10000,
        });

        console.log("✅ MongoDB connected successfully!");

        const server = app.listen(PORT, () => {
            console.log(`🚀 AgriVision API running at http://localhost:${PORT}`);
            console.log(`   Health check endpoint: http://localhost:${PORT}/api/health`);
            console.log(`   Diagnosis API: http://localhost:${PORT}/api/diagnoses`);
            console.log(`   Image Upload: http://localhost:${PORT}/api/diagnoses/upload`);
        });

        // Graceful shutdown handling
        let isShuttingDown = false;
        const gracefulShutdown = async (signal) => {
            if (isShuttingDown) return;
            isShuttingDown = true;
            console.log(`\nReceived ${signal}. Initiating graceful shutdown...`);

            try {
                if (server) {
                    await new Promise((resolve, reject) => {
                        server.close((err) => (err ? reject(err) : resolve()));
                    });
                    console.log("HTTP server closed.");
                }
                await mongoose.connection.close();
                console.log("MongoDB connection closed.");
                process.exit(0);
            } catch (shutdownErr) {
                console.error("Error during shutdown:", shutdownErr.message);
                process.exit(1);
            }
        };

        process.on("SIGINT", () => gracefulShutdown("SIGINT"));
        process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    } catch (error) {
        handleConnectionError(error);
        process.exit(1);
    }
}

startServer();
