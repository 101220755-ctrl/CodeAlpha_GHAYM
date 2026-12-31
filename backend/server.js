require("dotenv").config();

const express = require("express");
const cors = require("cors");

const db = require("./db");

// Import Routes

const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const orderRoutes = require("./routes/orders");
const rewardRoutes = require("./routes/rewards");

const app = express();

// ============================
// MIDDLEWARE
// ============================

app.use(cors());

app.use(express.json());

// ============================
// API ROUTES
// ============================

app.use("/api/auth", authRoutes);

app.use("/api/products", productRoutes);

app.use("/api/orders", orderRoutes);

app.use("/api/rewards", rewardRoutes);

// ============================
// HOME ROUTE
// ============================

app.get("/", (req, res) => {

    res.send("GHAYM Backend is running!");

});

// ============================
// TEST DATABASE CONNECTION
// ============================

app.get("/api/test-db", async (req, res) => {

    try {

        await db.query("SELECT 1");

        res.json({
            message: "Database connected successfully!"
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Database connection failed"
        });

    }

});

// ============================
// START SERVER
// ============================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

    console.log(
        `Server running on http://localhost:${PORT}`
    );

});