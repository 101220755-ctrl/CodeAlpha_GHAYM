const express = require("express");
const jwt = require("jsonwebtoken");
const db = require("../db");

const router = express.Router();

const validRewards = [
    "discount5",
    "discount10",
    "discount15",
    "delivery",
    "sample",
    "wrap"
];

router.post("/", async (req, res) => {

    let connection;
    let transactionStarted = false;

    try {

        const {
            fullName,
            phone,
            email,
            city,
            address,
            notes,
            paymentMethod,
            items
        } = req.body;

        // VALIDATE CUSTOMER

        const fields = [
            fullName,
            phone,
            email,
            city,
            address
        ];

        if (fields.some(value =>
            typeof value !== "string" || !value.trim()
        )) {

            return res.status(400).json({
                message: "Please fill in all required fields."
            });
        }

        if (
            fullName.length > 100 ||
            phone.length > 30 ||
            email.length > 255 ||
            city.length > 100 ||
            address.length > 2000 ||
            (notes != null &&
                (typeof notes !== "string" || notes.length > 2000))
        ) {

            return res.status(400).json({
                message: "Invalid customer information."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {

            return res.status(400).json({
                message: "Invalid email address."
            });
        }

        if (paymentMethod !== "cod") {

            return res.status(400).json({
                message: "Only cash on delivery is available."
            });
        }

        // VALIDATE CART

        if (
            !Array.isArray(items) ||
            !items.length ||
            items.length > 100
        ) {

            return res.status(400).json({
                message: "Your shopping bag is empty or invalid."
            });
        }

        const productIds = new Set();

        for (const item of items) {

            if (
                !item ||
                !Number.isSafeInteger(item.productId) ||
                item.productId < 1 ||
                !Number.isInteger(item.quantity) ||
                item.quantity < 1 ||
                item.quantity > 99 ||
                productIds.has(item.productId)
            ) {

                return res.status(400).json({
                    message: "Invalid product or quantity."
                });
            }

            productIds.add(item.productId);
        }

        // AUTHENTICATION

        let userId = null;

        const authorization = req.headers.authorization;

        if (authorization) {

            try {

                if (!authorization.startsWith("Bearer ")) {
                    throw new Error();
                }

                const decoded = jwt.verify(
                    authorization.slice(7),
                    process.env.JWT_SECRET,
                    { algorithms: ["HS256"] }
                );

                if (!Number.isSafeInteger(decoded.id) || decoded.id < 1) {
                    throw new Error();
                }

                userId = decoded.id;

            } catch {

                return res.status(401).json({
                    message: "Session expired. Please log in again."
                });
            }
        }

        // START TRANSACTION

        connection = await db.getConnection();

        await connection.beginTransaction();

        transactionStarted = true;

        async function cancel(status, message) {

            await connection.rollback();

            transactionStarted = false;

            return res.status(status).json({ message });
        }

        let reward = null;

        // GET CUSTOMER REWARD

        if (userId !== null) {

            const [users] = await connection.execute(
                "SELECT id FROM users WHERE id = ? FOR UPDATE",
                [userId]
            );

            if (!users.length) {

                return await cancel(
                    401,
                    "Account not found."
                );
            }

            const [rewards] = await connection.execute(
                `SELECT reward
                 FROM active_rewards
                 WHERE user_id = ?
                 FOR UPDATE`,
                [userId]
            );

            if (rewards.length) {

                reward = rewards[0].reward;

                if (!validRewards.includes(reward)) {

                    return await cancel(
                        409,
                        "Invalid active reward."
                    );
                }
            }
        }

        // Prevent an unexpected price change at checkout

        if (
            Object.prototype.hasOwnProperty.call(
                req.body, "expectedReward"
            ) &&
            req.body.expectedReward !== reward
        ) {

            return await cancel(
                409,
                "Your reward has changed. Please refresh checkout."
            );
        }

        // GET REAL PRODUCT PRICES

        let subtotalCents = 0;

        const orderItems = [];

        for (const item of items) {

            const [products] = await connection.execute(
                "SELECT id, price FROM products WHERE id = ?",
                [item.productId]
            );

            if (!products.length) {

                return await cancel(
                    404,
                    "A product in your bag was not found."
                );
            }

            const product = products[0];

            const price = Number(product.price);

            if (!Number.isFinite(price) || price < 0) {

                return await cancel(
                    500,
                    "Invalid product price."
                );
            }

            subtotalCents +=
                Math.round(price * 100) * item.quantity;

            orderItems.push({
                productId: product.id,
                quantity: item.quantity,
                price
            });
        }

        // APPLY REWARD

        let discountCents = 0;

        let deliveryCents = 400;

        switch (reward) {

            case "discount5":
                discountCents = Math.round(subtotalCents * 0.05);
                break;

            case "discount10":
                discountCents = Math.round(subtotalCents * 0.10);
                break;

            case "discount15":
                discountCents = Math.round(subtotalCents * 0.15);
                break;

            case "delivery":
                deliveryCents = 0;
                break;
        }

        const subtotal = subtotalCents / 100;

        const discount = discountCents / 100;

        const deliveryFee = deliveryCents / 100;

        const total = (
            subtotalCents -
            discountCents +
            deliveryCents
        ) / 100;

        if (
            subtotal > 99999999.99 ||
            total > 99999999.99
        ) {

            return await cancel(
                400,
                "Order total exceeds the allowed limit."
            );
        }

        // SAVE ORDER

        const [result] = await connection.execute(

            `INSERT INTO orders (
                user_id,
                full_name,
                phone,
                email,
                city,
                address,
                notes,
                payment_method,
                subtotal,
                delivery_fee,
                discount,
                reward,
                total,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,

            [
                userId,
                fullName.trim(),
                phone.trim(),
                email.trim(),
                city.trim(),
                address.trim(),
                notes?.trim() || "",
                "cod",
                subtotal,
                deliveryFee,
                discount,
                reward,
                total,
                "pending"
            ]
        );

        const orderId = result.insertId;

        // SAVE ORDER ITEMS

        for (const item of orderItems) {

            await connection.execute(

                `INSERT INTO order_items (
                    order_id,
                    product_id,
                    quantity,
                    price
                )
                VALUES (?, ?, ?, ?)`,

                [
                    orderId,
                    item.productId,
                    item.quantity,
                    item.price
                ]
            );
        }

        // CONSUME REWARD

        if (userId !== null && reward) {

            await connection.execute(
                "DELETE FROM active_rewards WHERE user_id = ?",
                [userId]
            );
        }

        await connection.commit();

        transactionStarted = false;

        res.status(201).json({

            message: "Order placed successfully!",
            orderId,
            subtotal,
            discount,
            deliveryFee,
            reward,
            total,
            status: "pending"
        });

    } catch (error) {

        if (connection && transactionStarted) {

            await connection.rollback().catch(console.error);
        }

        console.error(error);

        res.status(500).json({
            message: "Unable to place your order."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});
// ============================
// GET MY ORDERS
// ============================

router.get("/my-orders", async (req, res) => {

    let userId;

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

        userId = decoded.id;

        if (!Number.isSafeInteger(userId) || userId < 1) {
            throw new Error("Invalid user");
        }

    } catch {

        return res.status(401).json({
            message: "Please log in again."
        });
    }

    try {

        const [orders] = await db.execute(
            `SELECT * FROM orders
             WHERE user_id = ?
             ORDER BY created_at DESC, id DESC`,
            [userId]
        );

        for (const order of orders) {

            const [items] = await db.execute(
                `SELECT
                    oi.product_id,
                    oi.quantity,
                    oi.price,
                    p.name,
                    p.image
                 FROM order_items oi
                 JOIN products p
                    ON p.id = oi.product_id
                 WHERE oi.order_id = ?`,
                [order.id]
            );

            order.items = items;
        }

        res.json(orders);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Unable to load your orders."
        });
    }
});
module.exports = router;