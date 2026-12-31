const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");

const router = express.Router();

// ============================
// REGISTER
// ============================

router.post("/register", async (req, res) => {

    try {

        const { fullName, email, password } = req.body;

        if (
            typeof fullName !== "string" ||
            !fullName.trim() ||
            fullName.length > 100 ||
            typeof email !== "string" ||
            email.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Please enter valid information."
            });
        }

        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password must be at least 8 characters and at most 72 bytes."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const hashedPassword = await bcrypt.hash(password, 12);

        await db.execute(
            "INSERT INTO users (full_name, email, password) VALUES (?, ?, ?)",
            [fullName.trim(), normalizedEmail, hashedPassword]
        );

        res.status(201).json({
            message: "Account created successfully!"
        });

    } catch (error) {

        if (error.code === "ER_DUP_ENTRY") {

            return res.status(409).json({
                message: "Email already registered."
            });
        }

        console.error(error);

        res.status(500).json({
            message: "Something went wrong."
        });
    }
});

// ============================
// LOGIN
// ============================

router.post("/login", async (req, res) => {

    try {

        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Please enter your email and password."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const [users] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (users.length === 0) {

            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const user = users[0];

        const validPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!validPassword) {

            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            { id: user.id },
            process.env.JWT_SECRET,
            { expiresIn: "24h" }
        );

        res.json({
            message: "Login successful!",
            token: token,
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email
            }
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Something went wrong."
        });
    }
});

module.exports = router;