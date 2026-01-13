const Material = require('../models/Material');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');

// @desc Process Purchase
// backend/controllers/procurementController.js

// @desc Process Purchase (PO Generation - Standard Multi-Product)
exports.createPurchase = async (req, res) => {
    try {
        const { vendor, items, discountPercent, gstPercent } = req.body;

        // 🛡️ 1. Validation: Ensure items array is present and valid
        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ msg: "Validation Error: No items selected for purchase." });
        }

        let calculatedItems = [];
        let subtotalGross = 0;

        // 🟢 2. Loop through each item to validate and calculate line totals
        for (const item of items) {
            // Use exact destructured keys from your frontend payload
            const { itemId, itemType, qty, unitPrice } = item;

            if (!itemId) {
                return res.status(400).json({ msg: "One or more items are missing a valid ID. Please re-select." });
            }

            let itemName = 'Unknown Item';
            let fetchedItem = null;

            // 🎯 Branching logic: Query correct collection based on type
            // Note: itemType must exactly match 'Raw Material' or 'Finished Good'
            if (itemType === 'Raw Material') {
                fetchedItem = await Material.findById(itemId);
            } else if (itemType === 'Finished Good') {
                fetchedItem = await Product.findById(itemId);
            }

            // 🛡️ 3. Safety Check: If ID isn't found in the designated collection
            if (!fetchedItem) {
                return res.status(404).json({ 
                    msg: `Item not found: ${itemId} (Type: ${itemType}). Please refresh your stock list.` 
                });
            }

            itemName = fetchedItem.name;
            const lineTotal = Number(qty || 0) * Number(unitPrice || 0);
            subtotalGross += lineTotal;

            // 🎯 Map item details to the structure expected by PurchaseOrder model
            calculatedItems.push({
                item_id: itemId,
                itemName: itemName,
                itemType: itemType,
                orderedQty: Number(qty),
                receivedQty: 0,
                unitPrice: Number(unitPrice),
                status: 'Pending'
            });
        }

        // 🟢 4. Final Financial Calculations (Global for the entire PO)
        const discountAmount = subtotalGross * (Number(discountPercent || 0) / 100);
        const taxable = subtotalGross - discountAmount;
        const totalAmount = taxable + (taxable * (Number(gstPercent || 18) / 100));

        // 🟢 5. Create the multi-item Purchase Order
        const newPO = await PurchaseOrder.create({
            vendor_id: vendor,
            items: calculatedItems, 
            discountPercent: Number(discountPercent || 0),
            gstPercent: Number(gstPercent || 18),
            totalAmount: totalAmount,
            status: 'Pending',
            orderDate: new Date()
        });

        // 🟢 6. Optional: Update Vendor Balance (Owed Amount)
        if (vendor) {
            await Vendor.findByIdAndUpdate(vendor, { $inc: { balance: totalAmount } });
        }

        res.status(201).json({ 
            success: true, 
            msg: `Purchase Order Created with ${calculatedItems.length} items. ✅`, 
            order: newPO 
        });

    } catch (error) {
        // Log details to server console while sending a clean message to user
        console.error("PO Creation Critical Error:", error); 
        res.status(500).json({ msg: "Server Error: " + error.message });
    }
};