const express = require("express");
const db = require("../db");

const router = express.Router();

// Get All Products

router.get("/", async (req, res) => {
    try {

        const [products] = await db.query(
            "SELECT * FROM products ORDER BY id"
        );

        res.json(products);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Unable to load products."
        });
    }
});

// Get Single Product

router.get("/:id", async (req, res) => {
    try {

        const [products] = await db.execute(
            "SELECT * FROM products WHERE id = ?",
            [req.params.id]
        );

        if (products.length === 0) {
            return res.status(404).json({
                message: "Product not found."
            });
        }

        res.json(products[0]);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Unable to load product."
        });
    }
});

module.exports = router;