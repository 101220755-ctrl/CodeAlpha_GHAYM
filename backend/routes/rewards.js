const express = require("express");
const jwt = require("jsonwebtoken");
const db = require("../db");
const crypto = require("crypto");

const router = express.Router();

const rewards = [
    "discount5",
    "delivery",
    "discount10",
    "sample",
    "discount15",
    "wrap"
];

const weights = [30, 20, 20, 10, 5, 15];

// ============================
// AUTHENTICATION
// ============================

function authenticate(req, res, next) {

    try {

        const authorization = req.headers.authorization || "";

        if (!authorization.startsWith("Bearer ")) {
            throw new Error("Missing token");
        }

        const token = authorization.slice(7);

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        if (!Number.isSafeInteger(decoded.id) || decoded.id < 1) {
            throw new Error("Invalid user");
        }

        req.userId = decoded.id;

        next();

    } catch {

        return res.status(401).json({
            message: "Please log in first."
        });
    }
}

// ============================
// GET ACTIVE REWARD
// ============================

router.get("/active", authenticate, async (req, res) => {

    try {

        const [rows] = await db.execute(

            "SELECT reward FROM active_rewards WHERE user_id = ?",

            [req.userId]
        );

        return res.json({

            reward: rows.length > 0
                ? rows[0].reward
                : null
        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            message: "Unable to load reward."
        });
    }
});

// ============================
// SPIN THE SKY
// ============================

router.post("/spin", authenticate, async (req, res) => {

    try {

        const userId = req.userId;

        const items = req.body.items;

        // Validate Shopping Bag

        if (
            !Array.isArray(items) ||
            items.length === 0 ||
            items.length > 100 ||
            items.some(item =>
                !item ||
                !Number.isSafeInteger(item.productId) ||
                item.productId < 1 ||
                !Number.isInteger(item.quantity) ||
                item.quantity < 1 ||
                item.quantity > 99
            )
        ) {

            return res.status(400).json({
                message: "Add a fragrance first."
            });
        }

        // Validate Products

        const ids = [
            ...new Set(items.map(item => item.productId))
        ];

        const [products] = await db.query(

            "SELECT id FROM products WHERE id IN (?)",

            [ids]
        );

        if (products.length !== ids.length) {

            return res.status(400).json({
                message: "Invalid shopping bag."
            });
        }

        // Check Existing Reward

        const [existing] = await db.execute(

            "SELECT reward FROM active_rewards WHERE user_id = ?",

            [userId]
        );

        if (existing.length > 0) {

            return res.json({

                reward: existing[0].reward,

                alreadyClaimed: true
            });
        }

        // Generate Random Reward

        let number = crypto.randomInt(100);

        let index = 0;

        while (number >= weights[index]) {

            number -= weights[index];

            index++;
        }

        const reward = rewards[index];

        // Save Reward

        await db.execute(

            `INSERT INTO active_rewards (user_id, reward)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE user_id = user_id`,

            [userId, reward]
        );

        // Read Saved Reward

        const [rows] = await db.execute(

            "SELECT reward FROM active_rewards WHERE user_id = ?",

            [userId]
        );

        return res.json({

            reward: rows[0].reward
        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            message: "Unable to reveal reward."
        });
    }
});

module.exports = router;