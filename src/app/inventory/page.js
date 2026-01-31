"use client";

import { useEffect, useState, useMemo } from "react";

import {
  FiPlus,
  FiBox,
  FiLayers,
  FiX,
  FiClipboard,
  FiEdit3,
  FiPackage,
  FiCalendar,
  FiActivity,
  FiRefreshCw,
  FiSearch,
} from "react-icons/fi";

import AddMaterialModal from "./AddMaterialModal";

import ProductForm from "@/components/ProductForm";

import ViewRecipeModal from "./ViewRecipeModal";

import api from "@/utils/api";

import AuthGuard from "@/components/AuthGuard";

export default function InventoryPage() {
  const [loading, setLoading] = useState(true);

  const [recalcLoading, setRecalcLoading] = useState(false);

  const [modalMode, setModalMode] = useState("NONE");

  const [selectedRecipeProduct, setSelectedRecipeProduct] = useState(null);

  // 🟢 Edit States

  const [editingProduct, setEditingProduct] = useState(null);

  const [editingMaterial, setEditingMaterial] = useState(null); // New State for RM

  const [viewStockItem, setViewStockItem] = useState(null);

  const [rawMaterials, setRawMaterials] = useState([]);

  const [products, setProducts] = useState([]);

  const [filterType, setFilterType] = useState("ALL");

  const [filterHealth, setFilterHealth] = useState("ALL");

  const [searchQuery, setSearchQuery] = useState("");
  const [adjustmentItem, setAdjustmentItem] = useState(null); // 🎯 For Manual Adjustment
  const [user, setUser] = useState(null); // 🎯 To store user role
  useEffect(() => {
    fetchStock();
    // 🎯 Get current user to check for Admin role
    const storedUser = localStorage.getItem("userInfo");
    if (storedUser) setUser(JSON.parse(storedUser));
  }, []);

  const fetchStock = async () => {
    setLoading(true);

    try {
      const [matRes, prodRes] = await Promise.all([
        api.get("/inventory/stock"),

        api.get("/products"),
      ]);

      setRawMaterials(matRes.data);

      setProducts(prodRes.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculate = async () => {
    if (
      !confirm(
        "This will update Health Status for all items based on the new formula. Proceed?"
      )
    )
      return;

    setRecalcLoading(true);

    try {
      await api.post("/inventory/recalculate");

      alert("✅ System Updated! All items recalculated.");

      fetchStock();
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setRecalcLoading(false);
    }
  };

  const unifiedData = useMemo(() => {
    const formattedRM = rawMaterials.map((m) => ({
      ...m,
      type: "Raw Material",
      status: m.status || "UNKNOWN",
    }));

    const formattedFG = products.map((p) => ({
      ...p,
      type: "Finished Good",
      status: p.status || "UNKNOWN",
      bom: p.bom,
    }));

    let combined = [...formattedRM, ...formattedFG];

    combined = combined.map((i) => {
      const currentStock = i.stock?.current || i.stock?.warehouse || 0;

      const totalSFG = i.stock?.semiFinished?.reduce((sum, lot) => sum + (lot.qty || 0), 0) || 0;
      const targetStock = i.stockAtLeast || i.safetyStock || 1;

      const healthRatio = (currentStock / targetStock) * 100;

      return {
        _id: i._id,

        idDisplay: i.materialId || i.sku,

        name: i.name,

        type: i.type,

        unit: i.unit || "PCS",

        current: currentStock,
        sfgStock: totalSFG,

        reserved: i.stock?.reserved || 0,

        stockAtLeast: targetStock,

        health: healthRatio,

        status: i.status,

        bom: i.bom,

        batches: i.stock?.batches || [],

        original: i,
      };
    });

    // Filters

    if (filterType !== "ALL")
      combined = combined.filter((i) =>
        filterType === "RM"
          ? i.type === "Raw Material"
          : i.type === "Finished Good"
      );

    if (filterHealth !== "ALL")
      combined = combined.filter((i) => i.status === filterHealth);

    // Search Filter

    if (searchQuery.trim() !== "") {
      const query = searchQuery.toLowerCase();

      combined = combined.filter(
        (i) =>
          i.name.toLowerCase().includes(query) ||
          i.idDisplay.toLowerCase().includes(query) ||
          i.type.toLowerCase().includes(query)
      );
    }

    return combined;
  }, [rawMaterials, products, filterType, filterHealth, searchQuery]);

  const getStatusBadge = (status) => {
    const s = status ? status.toUpperCase() : "UNKNOWN";

    if (s === "CRITICAL")
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-600 border border-red-100">
          CRITICAL
        </span>
      );

    if (s === "MEDIUM")
      return (
        <span className="px-3 py-1 rounded-full text-[10px] font-black bg-orange-50 text-orange-600 border border-orange-100">
          MEDIUM
        </span>
      );

    if (s === "OPTIMAL")
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-600 border border-emerald-100">
          OPTIMAL
        </span>
      );

    if (s === "EXCESS")
      return (
        <span className="px-3 py-1 rounded-full text-xs font-black bg-purple-50 text-purple-600 border border-purple-100">
          EXCESS
        </span>
      );

    return (
      <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
        {s}
      </span>
    );
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product.original);

    setModalMode("ADD_FG");
  };

  // 🟢 NEW: Handle Edit Material

  const handleEditMaterial = (material) => {
    setEditingMaterial(material.original);

    setModalMode("ADD_RM");
  };

  // 🟢 NEW: Close Handler to reset edit state

  const handleCloseRMModal = () => {
    setModalMode("NONE");

    setEditingMaterial(null);
  };

  return (
    <AuthGuard requiredPermission="inventory">
      <div className="space-y-8 animate-in ml-7 fade-in duration-500">
        {/* Header & Filters */}

        <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              Master Inventory
            </h1>

            <p className="text-slate-800 font-bold mt-2 text-md">
              Unified view of Raw Materials & Finished Goods.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleRecalculate}
              disabled={recalcLoading}
              className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 text-slate-600 text-lg font-bold rounded-xl hover:bg-slate-200 transition-all"
            >
              <FiRefreshCw className={recalcLoading ? "animate-spin" : ""} />

              {recalcLoading ? "Fixing Data..." : "Refresh Health"}
            </button>

            <button
              onClick={() => {
                setEditingProduct(null);
                setEditingMaterial(null);
                setModalMode("SELECTION");
              }}
              className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-lg font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
            >
              <FiPlus /> Add Item
            </button>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row justify-between items-end gap-6">
          <div className="flex flex-col md:flex-row gap-6 w-full lg:w-auto">
            {/* Search Filter UI */}

            <div className="w-full md:w-64">
              <label className="block text-lg font-bold text-slate-700 mb-2">
                Search Item
              </label>

              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  placeholder="Name, SKU or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-lg focus:ring-2 focus:ring-slate-200 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-lg font-bold text-slate-800 uppercase tracking-wider mb-2">
                Item Type
              </label>

              <div className="flex bg-white rounded-lg border border-slate-300 overflow-hidden w-fit">
                <button
                  onClick={() => setFilterType("ALL")}
                  className={`px-5 py-2.5 text-lg font-bold border-r ${filterType === "ALL"
                    ? "bg-slate-800 text-white"
                    : "hover:bg-slate-50"
                    }`}
                >
                  All
                </button>

                <button
                  onClick={() => setFilterType("RM")}
                  className={`px-5 py-2.5 text-lg font-bold border-r ${filterType === "RM"
                    ? "bg-slate-800 text-white"
                    : "hover:bg-slate-50"
                    }`}
                >
                  Raw
                </button>

                <button
                  onClick={() => setFilterType("FG")}
                  className={`px-5 py-2.5 text-lg font-bold ${filterType === "FG"
                    ? "bg-slate-800 text-white"
                    : "hover:bg-slate-50"
                    }`}
                >
                  FG
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-lg font-bold text-slate-800 uppercase tracking-wider mb-2">
              Health Status
            </label>

            <div className="flex rounded-lg overflow-hidden w-fit shadow-sm">
              <button
                onClick={() => setFilterHealth("ALL")}
                className={`px-4 py-2 text-lg font-bold text-white ${filterHealth === "ALL" ? "bg-slate-600" : "bg-slate-400"
                  }`}
              >
                All
              </button>

              <button
                onClick={() => setFilterHealth("CRITICAL")}
                className={`px-4 py-2 text-lg font-bold text-white bg-red-500 hover:bg-red-600 ${filterHealth === "CRITICAL" ? "ring-2 ring-red-300" : ""
                  }`}
              >
                Critical
              </button>

              <button
                onClick={() => setFilterHealth("MEDIUM")}
                className={`px-4 py-2 text-lg font-bold text-white bg-amber-400 hover:bg-amber-500 ${filterHealth === "MEDIUM" ? "ring-2 ring-amber-300" : ""
                  }`}
              >
                Medium
              </button>

              <button
                onClick={() => setFilterHealth("OPTIMAL")}
                className={`px-4 py-2 text-lg font-bold text-white bg-emerald-500 hover:bg-emerald-600 ${filterHealth === "OPTIMAL" ? "ring-2 ring-emerald-300" : ""
                  }`}
              >
                Optimal
              </button>

              <button
                onClick={() => setFilterHealth("EXCESS")}
                className={`px-4 py-2 text-lg font-bold text-white bg-purple-600 hover:bg-purple-700 ${filterHealth === "EXCESS" ? "ring-2 ring-purple-300" : ""
                  }`}
              >
                Excess
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-lg uppercase tracking-wide text-slate-900 font-semibold">
                <th className="px-6 py-4 w-64">Item Details</th>

                <th className="px-6 py-4">Type</th>

                <th className="px-6 py-4">Stock</th>

                <th className="px-6 py-4 bg-slate-100/50 border-l border-slate-200">
                  Stock At Least
                </th>

                <th className="px-6 py-4 bg-slate-100/50 w-48">Health %</th>

                <th className="px-6 py-4 text-center">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {unifiedData.map((item) => (
                <tr
                  key={item._id}
                  className="hover:bg-slate-50/50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="font-medium text-slate-900 font-semibold">
                        {item.name}
                      </div>

                      {/* 🟢 Finished Good Edit */}

                      {/* 🟢 Finished Good Edit & Adjust */}
                      {item.type === "Finished Good" && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleEditProduct(item)}
                            className="text-slate-900 text-medium font-bold hover:text-blue-600 transition-colors p-1 rounded hover:bg-blue-50"
                            title="Edit Product"
                          >
                            <FiEdit3 size={14} />
                          </button>

                          {/* 🎯 Manual Adjustment Button for FG (Admin Only) */}
                          {user?.role === "Admin" && (
                            <button
                              onClick={() => setAdjustmentItem(item)}
                              className="text-slate-900 text-medium font-bold hover:text-amber-600 transition-colors p-1 rounded hover:bg-amber-50"
                              title="Manual Stock Adjust"
                            >
                              <FiRefreshCw size={14} />
                            </button>
                          )}
                        </div>
                      )}

                      {/* 🟢 NEW: Raw Material Edit */}

                      {/* Raw Material Edit & Adjust */}
                      {item.type === "Raw Material" && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleEditMaterial(item)}
                            className="text-slate-900 text-medium font-bold hover:text-blue-600 transition-colors p-1 rounded hover:bg-blue-50"
                            title="Edit Material"
                          >
                            <FiEdit3 size={14} />
                          </button>

                          {/* 🎯 Manual Adjustment Button (Admin Only) */}
                          {user?.role === "Admin" && (
                            <button
                              onClick={() => setAdjustmentItem(item)}
                              className="text-slate-900 text-medium font-bold hover:text-amber-600 transition-colors p-1 rounded hover:bg-amber-50"
                              title="Manual Stock Adjust"
                            >
                              <FiRefreshCw size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="text-md text-slate-600 font-mono mt-0.5">
                      {item.idDisplay}
                    </div>

                    {item.type === "Finished Good" && (
                      <button
                        onClick={() => setSelectedRecipeProduct(item)}
                        className="text-sm font-bold text-blue-600 hover:underline flex items-center gap-1 mt-1"
                      >
                        <FiClipboard size={10} /> View BOM
                      </button>
                    )}
                  </td>

                  <td className="px-6 py-4">
                    {item.type === "Raw Material" ? (
                      <span className="text-md font-semibold text-slate-500 flex gap-1">
                        <FiBox /> RM
                      </span>
                    ) : (
                      <span className="text-md font-semibold text-blue-600 bg-blue-50 px-2 py-1 rounded flex gap-1 w-fit">
                        <FiLayers /> FG
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-center">
                    <div className="font-mono font-bold text-slate-700 text-lg">
                      {Number(item.current).toFixed(2)}{" "}
                      <span className="text-xs text-slate-500 font-semibold">{item.unit}</span>
                    </div>
                    {/* 🟢 FIXED: Safe access to original object batches */}
                    {item.original?.stock?.batches?.length > 0 && (
                      <button
                        onClick={() => setViewStockItem(item.original)}
                        className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1 mt-1 bg-blue-50 px-2 py-0.5 rounded mx-auto"
                      >
                        <FiPackage size={10} /> View Lots
                      </button>
                    )}
                  </td>

                  {/* Stock At Least */}

                  <td className="px-6 py-4 font-mono font-bold text-slate-500 bg-slate-50/50 border-l border-slate-100">
                    {Number(item.stockAtLeast).toFixed(2)}
                  </td>

                  {/* Health % */}

                  <td className="px-6 py-4 bg-slate-50/50">
                    <div className="w-full">
                      <div className="flex justify-between items-end mb-1">
                        <span
                          className={`text-md font-bold ${item.health <= 33
                            ? "text-red-600"
                            : item.health <= 66
                              ? "text-amber-500"
                              : item.health <= 100
                                ? "text-emerald-600"
                                : "text-purple-600"
                            }`}
                        >
                          {item.health.toFixed(2)}%
                        </span>

                        {item.health <= 33 && (
                          <FiActivity
                            className="text-red-500 animate-pulse"
                            size={12}
                          />
                        )}
                      </div>

                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${item.health <= 33
                            ? "bg-red-500"
                            : item.health <= 66
                              ? "bg-amber-400"
                              : item.health <= 100
                                ? "bg-emerald-500"
                                : "bg-purple-500"
                            }`}
                          style={{ width: `${Math.min(item.health, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4 text-center text-md font-semibold">
                    {getStatusBadge(item.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {unifiedData.length === 0 && !loading && (
            <div className="p-12 text-center text-slate-400 font-medium">
              Inventory is empty or no items match your search.
            </div>
          )}
        </div>

        {modalMode === "SELECTION" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in zoom-in-95">
            <div className="bg-white rounded-2xl w-full max-w-lg p-8 shadow-2xl relative">
              <button
                onClick={() => setModalMode("NONE")}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
              >
                <FiX size={24} />
              </button>

              <h3 className="text-2xl font-black text-slate-900 mb-2">
                Add New Item
              </h3>

              <p className="text-slate-500 mb-8">
                What type of item are you adding to inventory?
              </p>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setModalMode("ADD_RM")}
                  className="p-6 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 transition-all group text-left"
                >
                  <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <FiBox size={24} />
                  </div>

                  <h4 className="font-bold text-slate-900 text-lg">
                    Raw Material
                  </h4>

                  <p className="text-xs text-slate-500 mt-1">
                    Fabric, buttons, thread, ink, etc.
                  </p>
                </button>

                <button
                  onClick={() => setModalMode("ADD_FG")}
                  className="p-6 rounded-2xl border-2 border-slate-100 hover:border-purple-500 hover:bg-purple-50 transition-all group text-left"
                >
                  <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <FiLayers size={24} />
                  </div>

                  <h4 className="font-bold text-slate-900 text-lg">
                    Finished Good
                  </h4>

                  <p className="text-xs text-slate-500 mt-1">
                    Products, garments, complete sets.
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 🟢 NEW: Pass initialData to AddMaterialModal for editing */}

        {modalMode === "ADD_RM" && (
          <AddMaterialModal
            initialData={editingMaterial}
            onClose={handleCloseRMModal}
            onSuccess={() => {
              handleCloseRMModal();
              fetchStock();
            }}
          />
        )}

        {modalMode === "ADD_FG" && (
          <ProductForm
            initialData={editingProduct}
            onClose={() => {
              setModalMode("NONE");
              setEditingProduct(null);
            }}
            onSuccess={() => {
              setModalMode("NONE");
              setEditingProduct(null);
              fetchStock();
            }}
          />
        )}

        {selectedRecipeProduct && (
          <ViewRecipeModal
            product={selectedRecipeProduct}
            onClose={() => setSelectedRecipeProduct(null)}
          />
        )}

        {/* 🟢 FIXED: BATCH / LOT MODAL with LOOSE PIECE TRACKING */}
        {viewStockItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[85vh]">
              <div className="px-6 py-5 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                <div>
                  <h3 className="font-black text-lg text-slate-900 flex items-center gap-2">
                    <FiPackage className="text-blue-600" /> Lot Breakdown
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wide mt-0.5">{viewStockItem.name}</p>
                </div>
                <button onClick={() => setViewStockItem(null)} className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors"><FiX /></button>
              </div>

              <div className="p-4 overflow-y-auto custom-scrollbar space-y-3">
                {viewStockItem?.stock?.batches?.length > 0 ? (
                  viewStockItem.stock.batches.map((batch, idx) => {
                    // 🟢 Logic: Check if lot number identifies a loose piece lot
                    const isLoose = batch.lotNumber?.includes('-LOOSE');
                    return (
                      <div key={idx} className={`p-4 rounded-2xl border transition-all ${isLoose ? 'bg-orange-50 border-orange-200 ring-1 ring-orange-100' : 'bg-slate-50 border-slate-100'}`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-black text-slate-800">{batch.lotNumber}</span>
                              {isLoose && <span className="bg-orange-600 text-white text-[8px] px-2 py-0.5 rounded-full font-black uppercase shadow-sm">Loose Lot</span>}
                            </div>
                            <div className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-tighter flex items-center gap-1">
                              <FiCalendar size={10} /> {new Date(batch.addedAt || batch.date || Date.now()).toLocaleDateString()}
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`text-lg font-black ${isLoose ? 'text-orange-700' : 'text-slate-900'}`}>{batch.qty}</p>
                            <p className="text-[9px] text-slate-400 font-black uppercase">{viewStockItem.unit || 'PCS'}</p>
                          </div>
                        </div>
                        {batch.boxCount > 0 && (
                          <div className="mt-3 pt-2 border-t border-slate-200/50 flex justify-between items-center">
                            <span className="text-[9px] font-black text-slate-400 uppercase">Packaging</span>
                            <span className="text-[9px] font-black text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">{batch.boxCount} STANDARD BOXES</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="py-12 text-center text-slate-400 italic text-sm">No batch data available.</div>
                )}
              </div>

              <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-between items-center">
                <span className="text-xs text-slate-400 font-black uppercase">Live Stock Total</span>
                <span className="text-2xl font-black text-slate-900">
                  {Number(viewStockItem.stock?.current || viewStockItem.stock?.warehouse || 0).toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
      {adjustmentItem && (
        <ManualAdjustmentModal
          item={adjustmentItem}
          onClose={() => setAdjustmentItem(null)}
          onSuccess={() => {
            setAdjustmentItem(null);
            fetchStock();
          }}
        />
      )}
    </AuthGuard>
  );
}

// 🟢 HELPER COMPONENT: MANUAL ADJUSTMENT
const ManualAdjustmentModal = ({ item, onClose, onSuccess }) => {
  const [qty, setQty] = useState("");
  const [type, setType] = useState("Deduct");
  const [selectedLot, setSelectedLot] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  // Filter batches that actually have stock
  const availableBatches = item.batches?.filter(b => b.qty > 0) || [];

  const handleAdjust = async () => {
    if (!qty || qty <= 0) return alert("Enter a valid quantity");
    if (type === "Deduct" && !selectedLot) return alert("Please select a lot to deduct from");

    setLoading(true);
    try {
      await api.post('/inventory/adjust-stock', {
        itemId: item._id,
        itemType: item.type,
        adjustmentType: type,
        lotNumber: selectedLot, // Sent to backend to target specific lot
        quantity: Number(qty),
        reason: reason || "Manual Admin Adjustment"
      });
      alert("✅ Stock Adjusted Successfully!");
      onSuccess();
    } catch (err) {
      alert("Error: " + (err.response?.data?.msg || err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden p-6 border border-slate-200">
        <h3 className="font-black text-slate-900 text-xl mb-1">Manual Adjustment</h3>
        <p className="text-xs text-slate-500 font-bold uppercase mb-6">{item.name}</p>

        <div className="space-y-4">
          <div className="flex gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => { setType("Deduct"); setSelectedLot(""); }}
              className={`flex-1 py-2 rounded-lg font-black text-xs transition-all ${type === 'Deduct' ? 'bg-red-500 text-white shadow-md' : 'text-slate-500'}`}
            >DEDUCT [-]</button>
            <button
              onClick={() => { setType("Add"); setSelectedLot("NEW-LOT"); }}
              className={`flex-1 py-2 rounded-lg font-black text-xs transition-all ${type === 'Add' ? 'bg-emerald-500 text-white shadow-md' : 'text-slate-500'}`}
            >ADD [+]</button>
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase">Adjustment Quantity</label>
            <input type="number" className="w-full border-2 border-slate-100 p-3 rounded-xl font-black text-lg outline-none focus:border-blue-500" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0.00" />
          </div>

          {type === "Deduct" && (
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase">Choose Lot to Deduct From</label>
              <select
                className="w-full border-2 border-slate-100 p-3 rounded-xl font-bold text-sm outline-none focus:border-blue-500"
                value={selectedLot}
                onChange={(e) => setSelectedLot(e.target.value)}
              >
                <option value="">-- Select a Batch --</option>
                {availableBatches.map((b, i) => (
                  <option key={i} value={b.lotNumber}>
                    {b.lotNumber} (Avail: {b.qty} {item.unit})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase">Reason / Note</label>
            <textarea className="w-full border-2 border-slate-100 p-3 rounded-xl font-bold text-xs outline-none focus:border-blue-500" rows="2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Damage, correction, sample, etc..." />
          </div>
        </div>

        <div className="flex gap-3 mt-8">
          <button onClick={onClose} className="flex-1 py-3 font-black text-slate-400 text-sm hover:text-slate-600 transition-colors">CANCEL</button>
          <button
            onClick={handleAdjust}
            disabled={loading}
            className={`flex-1 py-3 rounded-2xl font-black text-white shadow-lg transition-all active:scale-95 ${type === 'Deduct' ? 'bg-red-600 shadow-red-200' : 'bg-slate-900 shadow-slate-200'}`}
          >
            {loading ? "SAVING..." : "CONFIRM"}
          </button>
        </div>
      </div>
    </div>
  );
};
