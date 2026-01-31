"use client";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation"; // 🟢 Add this line
import api from "@/utils/api";
import AuthGuard from "@/components/AuthGuard";
import {
  FiShoppingCart,
  FiUser,
  FiPlus,
  FiX,
  FiTrash2,
  FiPhone,
  FiAlertCircle,
  FiArrowDown,
  FiTag,
  FiBox,
  FiActivity,
  FiRefreshCw,
  FiMapPin,
  FiMail,
  FiSearch,
  FiFilter,
  FiLayers,
} from "react-icons/fi";

export default function ProcurementPage() {
  const searchParams = useSearchParams();
  const [vendors, setVendors] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeTab, setActiveTab] = useState("RM");
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [isSubmittingVendor, setIsSubmittingVendor] = useState(false);
  const [isProcessingPurchase, setIsProcessingPurchase] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [pendingTrades, setPendingTrades] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [searchingIndex, setSearchingIndex] = useState(null);

  // Filters for Critical Stock Section
  const [critSearchQuery, setCritSearchQuery] = useState("");
  const [critTypeFilter, setCritTypeFilter] = useState("ALL");

  const [newVendor, setNewVendor] = useState({
    name: "",
    category: "Material Supplier",
    services: [],
    phone: "",
    email: "",
    gst: "",
    address: "",
  });

  const [formData, setFormData] = useState({
    vendor: "",
    discountPercent: 0,
    gstPercent: 18,
    items: [
      {
        itemId: "",
        itemType: "Raw Material",
        qty: "",
        unitPrice: "",
        searchQuery: "",
      },
    ],
  });

  useEffect(() => {
    fetchData();
  }, []);

  // 🟢 New Section: Sync Data from Production Planner URL
  useEffect(() => {
    const itemId = searchParams.get("itemId");
    const qty = searchParams.get("qty");
    const type = searchParams.get("type"); // 'RM' or 'FG'
    const name = searchParams.get("name");

    if (itemId && qty && type) {
      // 1. Switch to correct tab
      setActiveTab(type);

      // 2. Auto-fill the form items
      setFormData((prev) => ({
        ...prev,
        items: [
          {
            itemId: itemId,
            itemType: type === "RM" ? "Raw Material" : "Finished Good",
            qty: qty,
            unitPrice: "", // User fills the negotiated price
            searchQuery: name || "",
          },
        ],
      }));

      // 3. Optional: Smooth scroll to form
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [searchParams]);

  const fetchData = async () => {
    try {
      const [vRes, mRes, pRes, tRes] = await Promise.all([
        api.get("/vendors"),
        api.get("/inventory/stock"),
        api.get("/products"),
        api.get("/procurement/trading"),
      ]);
      setVendors(vRes.data);
      setMaterials(mRes.data);
      setProducts(pRes.data);
      setPendingTrades(Array.isArray(tRes.data) ? tRes.data : []);
    } catch (e) {
      console.error(e);
    }
  };

  // 1. IDENTIFY CRITICAL STOCK (RM + FG)
  const criticalStock = useMemo(() => {
    const critRM = (materials || [])
      .filter((m) => {
        const current = m.stock?.current || 0;
        const safety = m.safetyStock || 0;
        return safety > 0 && current <= safety;
      })
      .map((m) => ({
        ...m,
        type: "Raw Material",
        currentVal: m.stock?.current || 0,
        targetVal: m.safetyStock,
      }));

    const critFG = (products || [])
      .filter((p) => {
        const current = p.stock?.warehouse || 0;
        const safety = p.safetyStock || p.stockAtLeast || 0;
        return safety > 0 && current <= safety;
      })
      .map((p) => ({
        ...p,
        type: "Finished Good",
        currentVal: p.stock?.warehouse || 0,
        targetVal: p.safetyStock || p.stockAtLeast,
      }));

    const combined = [...critRM, ...critFG];

    return combined.filter((item) => {
      const matchesSearch = item.name
        .toLowerCase()
        .includes(critSearchQuery.toLowerCase());
      const matchesType =
        critTypeFilter === "ALL" ||
        (critTypeFilter === "RM" && item.type === "Raw Material") ||
        (critTypeFilter === "FG" && item.type === "Finished Good");
      return matchesSearch && matchesType;
    });
  }, [materials, products, critSearchQuery, critTypeFilter]);

  const addItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          itemId: "",
          itemType: activeTab === "RM" ? "Raw Material" : "Finished Good",
          qty: "",
          unitPrice: "",
          searchQuery: "",
        },
      ],
    }));
  };

  const removeItemRow = (index) => {
    if (formData.items.length === 1)
      return alert("At least one item is required.");
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const updateItemRow = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;
    setFormData({ ...formData, items: newItems });
  };

  const handleRowSelectItem = (index, item) => {
    const newItems = [...formData.items];
    newItems[index].itemId = item._id;
    newItems[index].searchQuery = item.name;
    newItems[index].itemType =
      activeTab === "RM" ? "Raw Material" : "Finished Good";
    newItems[index].unitPrice = item.costPrice || item.unitCost || "";
    setFormData({ ...formData, items: newItems });
    setSearchResults([]);
  };

  const calculateTotal = () => {
    const subtotal = formData.items.reduce((acc, item) => {
      const qty = Number(item.qty || 0);
      const price = Number(item.unitPrice || 0);
      return acc + qty * price;
    }, 0);
    const disc = Number(formData.discountPercent || 0);
    const gst = Number(formData.gstPercent || 0);
    const discountAmount = subtotal * (disc / 100);
    const taxableAmount = subtotal - discountAmount;
    return taxableAmount + taxableAmount * (gst / 100);
  };

  const handleRestock = (item) => {
    const isRM = item.type === "Raw Material";
    setActiveTab(isRM ? "RM" : "FG");

    const current = item.currentVal;
    const safety = item.targetVal;
    const deficit = Math.max(0, safety - current);
    const suggestedQty = deficit === 0 ? 10 : deficit;

    setFormData((prev) => ({
      ...prev,
      vendor: "",
      items: [
        {
          itemId: item._id,
          itemType: item.type,
          qty: suggestedQty,
          unitPrice: "",
          searchQuery: item.name,
        },
      ],
    }));

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getVendorNameForCard = (req) => {
    if (!req.vendorId) return "Not Assigned";
    if (typeof req.vendorId === "object" && req.vendorId.name)
      return req.vendorId.name;
    const found = vendors.find((v) => v._id === String(req.vendorId));
    if (found) return found.name;
    return "Unknown Vendor";
  };

  const handleLoadRequest = (req) => {
    setActiveTab("FG");
    let matchedVendorId = "";
    if (req.vendorId) {
      if (typeof req.vendorId === "object" && req.vendorId._id) {
        matchedVendorId = req.vendorId._id;
      } else {
        const directMatch = vendors.find((v) => v._id === req.vendorId);
        if (directMatch) matchedVendorId = directMatch._id;
        else {
          const nameMatch = vendors.find(
            (v) =>
              v.name.toLowerCase().trim() ===
              String(req.vendorId).toLowerCase().trim()
          );
          if (nameMatch) matchedVendorId = nameMatch._id;
        }
      }
    }
    setFormData((prev) => ({
      ...prev,
      vendor: matchedVendorId,
      items: [
        {
          itemId: req.productId?._id,
          itemType: "Finished Good",
          qty: req.totalQty,
          unitPrice: req.unitCost || req.cost || "",
          searchQuery: req.productId?.name || "",
        },
      ],
    }));
    setSelectedJobId(req._id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePurchase = async (e) => {
    if (e) e.preventDefault();
    const isListValid = formData.items.every(
      (item) => item.itemId && Number(item.qty) > 0
    );
    if (!formData.vendor) return alert("Please select a vendor.");
    if (!selectedJobId && !isListValid)
      return alert("Ensure all items are selected.");
    setIsProcessingPurchase(true);
    try {
      if (selectedJobId) {
        await api.post("/procurement/create-trading-po", {
          jobId: selectedJobId,
          vendorId: formData.vendor,
          costPerUnit: Number(formData.items[0].unitPrice),
        });
        alert("Trading PO Created! 🚀");
      } else {
        const payload = {
          vendorId: formData.vendor,
          items: formData.items.map((item) => ({
            itemId: item.itemId,
            itemName: item.searchQuery,
            itemType: item.itemType,
            qty: Number(item.qty),
            rate: Number(item.unitPrice),
          })),
          discountPercent: Number(formData.discountPercent || 0),
          gstPercent: Number(formData.gstPercent || 18),
          totalAmount: Number(calculateTotal()),
        };
        await api.post("/procurement/purchase", payload);
        alert("Purchase Order Created Successfully! ✅");
      }
      setSelectedJobId(null);
      setFormData({
        vendor: "",
        discountPercent: 0,
        gstPercent: 18,
        items: [
          {
            itemId: "",
            itemType: "Raw Material",
            qty: "",
            unitPrice: "",
            searchQuery: "",
          },
        ],
      });
      fetchData();
    } catch (error) {
      alert("Error: " + (error.response?.data?.msg || "Validation failed."));
    } finally {
      setIsProcessingPurchase(false);
    }
  };

  const handleAddVendor = async (e) => {
    e.preventDefault();
    setIsSubmittingVendor(true);
    try {
      await api.post("/vendors", newVendor);
      alert("Vendor Added Successfully");
      setShowVendorModal(false);
      setNewVendor({
        name: "",
        category: "Material Supplier",
        services: [],
        phone: "",
        email: "",
        gst: "",
        address: "",
      });
      fetchData();
    } catch (error) {
      alert("Error adding vendor");
    } finally {
      setIsSubmittingVendor(false);
    }
  };

  const deleteVendor = async (id) => {
    if (!confirm("Are you sure you want to delete this vendor?")) return;
    try {
      await api.delete(`/vendors/${id}`);
      fetchData();
    } catch (error) {
      alert("Error deleting vendor");
    }
  };

  const filteredVendors = vendors.filter((v) => {
    if (activeTab === "RM") return v.category === "Material Supplier";
    if (activeTab === "FG")
      return v.category === "Full Service Factory" || v.category === "Trading";
    return true;
  });

  return (
    <AuthGuard requiredPermission="procurement">
      <div className="space-y-8 ml-7 animate-in fade-in">
        <div className="border-b border-slate-200 pb-6 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Procurement Hub
            </h1>
            <p className="text-slate-800 mt-2 text-md font-semibold">
              Manage Purchases, Stock Strategy & Suppliers.
            </p>
          </div>
          <button
            onClick={() => setShowVendorModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
          >
            <FiPlus /> Add New Vendor
          </button>
        </div>

        <div className="gap-8">
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 h-fit scroll-mt-10">
            <h3 className="font-bold text-2xl mb-6 flex items-center gap-2 text-slate-800">
              <FiShoppingCart />
              {selectedJobId ? (
                <span className="text-purple-600">Fulfilling Request...</span>
              ) : (
                "Create Purchase Entry"
              )}
            </h3>

            <div className="flex gap-2 mb-6">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("RM");
                  setFormData({ ...formData, itemType: "Raw Material" });
                  setSelectedJobId(null);
                }}
                className={`flex-1 py-3 rounded-xl text-md font-bold transition-all ${activeTab === "RM"
                  ? "bg-slate-900 text-white shadow-md"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
              >
                Raw Material
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("FG");
                  setFormData({ ...formData, itemType: "Finished Good" });
                }}
                className={`flex-1 py-3 rounded-xl text-md font-bold transition-all ${activeTab === "FG"
                  ? "bg-slate-900 text-white shadow-md"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
              >
                Finished Goods
              </button>
            </div>

            <form onSubmit={handlePurchase} className="space-y-5">
              <div>
                <label className="text-lg  text-slate-900 uppercase tracking-wider mb-1 block">
                  Select{" "}
                  {activeTab === "RM"
                    ? "Material Supplier"
                    : "Partner / Factory"}
                </label>
                <div className="relative">
                  <select
                    className="w-full p-4 border border-slate-200 rounded-xl font-bold text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 outline-none appearance-none"
                    onChange={(e) =>
                      setFormData({ ...formData, vendor: e.target.value })
                    }
                    value={formData.vendor}
                    required
                  >
                    <option value="">-- Choose Vendor --</option>
                    {filteredVendors.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-4 text-slate-400 pointer-events-none">
                    ▼
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                {formData.items.map((item, index) => (
                  <div
                    key={index}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-200 relative animate-in slide-in-from-left-2"
                  >
                    {formData.items.length > 1 && (
                      <button
                        onClick={() => removeItemRow(index)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-lg hover:bg-red-600 transition-colors"
                      >
                        <FiX size={14} />
                      </button>
                    )}
                    <div className="grid grid-cols-1 gap-4">
                      <div className="relative">
                        <label className="text-md font-bold text-slate-700 uppercase mb-1 block">
                          Item Name
                        </label>
                        <input
                          type="text"
                          className="w-full p-3 border border-slate-200 rounded-xl font-bold text-md"
                          placeholder="Search item..."
                          value={item.searchQuery}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateItemRow(index, "searchQuery", val);
                            updateItemRow(index, "itemId", "");
                            const list =
                              activeTab === "RM" ? materials : products;
                            const filtered = list.filter((i) =>
                              i.name.toLowerCase().includes(val.toLowerCase())
                            );
                            setSearchResults(
                              filtered.length > 0 ? filtered : []
                            );
                            setSearchingIndex(index);
                          }}
                        />
                        {searchResults.length > 0 &&
                          searchingIndex === index && (
                            <div className="absolute z-50 w-full mt-1 bg-white border rounded-xl shadow-2xl max-h-40 overflow-y-auto">
                              {searchResults.map((res) => (
                                <div
                                  key={res._id}
                                  onClick={() =>
                                    handleRowSelectItem(index, res)
                                  }
                                  className="p-3 hover:bg-blue-50 cursor-pointer font-bold text-md"
                                >
                                  {res.name}
                                </div>
                              ))}
                            </div>
                          )}
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <input
                          type="number"
                          placeholder="Qty"
                          className="p-3 border border-slate-200 rounded-xl font-bold text-md"
                          value={item.qty}
                          onChange={(e) =>
                            updateItemRow(index, "qty", e.target.value)
                          }
                        />
                        <input
                          type="number"
                          placeholder="Rate"
                          className="p-3 border border-slate-200 rounded-xl font-bold text-md"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateItemRow(index, "unitPrice", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addItemRow}
                  className="w-full py-3 border-2 border-dashed border-slate-500 rounded-xl text-slate-800 font-extrabold text-md uppercase hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                >
                  <FiPlus /> Add Another Product
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-md font-black text-slate-600 uppercase mb-1">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    value={formData.discountPercent ?? 0}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        discountPercent: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-md font-black text-slate-600 uppercase mb-1">
                    GST (%)
                  </label>
                  <input
                    type="number"
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                    value={formData.gstPercent ?? 18}
                    onChange={(e) =>
                      setFormData({ ...formData, gstPercent: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl flex justify-between items-center border border-slate-100">
                <span className="text-md font-bold text-slate-600 uppercase">
                  Total Payable (Incl. GST)
                </span>
                <span className="text-2xl font-black text-slate-900">
                  ₹{calculateTotal().toFixed(2)}
                </span>
              </div>

              <button
                disabled={isProcessingPurchase}
                className={`w-full font-bold py-4 rounded-xl shadow-lg transition-all transform flex items-center justify-center gap-2 ${isProcessingPurchase
                  ? "bg-slate-400 cursor-not-allowed"
                  : selectedJobId
                    ? "bg-purple-600 hover:bg-purple-700 active:scale-[0.98]"
                    : "bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98]"
                  } text-white`}
              >
                {isProcessingPurchase ? (
                  <>
                    <FiRefreshCw className="animate-spin" /> Processing...
                  </>
                ) : selectedJobId ? (
                  "Confirm Trading Order"
                ) : (
                  "Confirm Purchase"
                )}
              </button>

              {selectedJobId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedJobId(null);
                    setFormData({
                      ...formData,
                      itemId: "",
                      qty: "",
                      unitPrice: "",
                    });
                  }}
                  className="w-full py-2 text-slate-400 text-xs font-bold hover:text-slate-600"
                >
                  Cancel Request & Clear Form
                </button>
              )}
            </form>
          </div>
        </div>

        <div className="space-y-8 pt-6 border-t border-slate-100">
          {Array.isArray(pendingTrades) && pendingTrades.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden animate-in slide-in-from-top-4">
              <div className="bg-purple-50 px-6 py-4 border-b border-purple-100 flex items-center justify-between">
                <h3 className="font-bold text-lg text-purple-900 flex items-center gap-2">
                  <FiAlertCircle /> Pending Full-Buy Requests
                </h3>
                <span className="bg-purple-600 text-white text-xs font-black px-2.5 py-1 rounded-full">
                  {pendingTrades.length} Action Items
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100 text-[10px] uppercase tracking-widest text-slate-500 font-bold">
                      <th className="px-6 py-4">Request ID</th>
                      <th className="px-6 py-4">Product Details</th>
                      <th className="px-6 py-4">Assigned Vendor</th>
                      <th className="px-6 py-4">Quantity</th>
                      <th className="px-6 py-4">Negotiated Rate</th>
                      <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pendingTrades.map((req) => (
                      <tr
                        key={req._id}
                        className="hover:bg-slate-50 transition-colors group"
                      >
                        <td className="px-6 py-4">
                          <span className="font-mono text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded">
                            {req.jobId}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-800 text-sm">
                            {req.productId?.name || "Unknown Product"}
                          </div>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="bg-purple-100 text-purple-700 text-[8px] font-black px-1.5 py-0.5 rounded uppercase">
                              Full Buy
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-slate-600 font-semibold text-xs">
                            <FiUser className="text-slate-400" />
                            {getVendorNameForCard(req)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                            <FiBox className="text-blue-500" />
                            {req.totalQty} Units
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1 text-emerald-600 font-black text-sm">
                            <FiTag className="text-emerald-400" size={14} />₹
                            {(req.unitCost || req.cost || 0).toLocaleString()}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => handleLoadRequest(req)}
                            className="bg-slate-900 text-white px-4 py-2 rounded-lg text-[10px] font-bold hover:bg-purple-600 transition-all flex items-center gap-2 ml-auto shadow-md"
                          >
                            Prepare PO <FiArrowDown />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CRITICAL STOCK ALERT (RM + FG with TAB FILTERS) */}
          <div className="bg-white border border-red-100 rounded-2xl shadow-sm overflow-hidden animate-in slide-in-from-top-4">
            <div className="bg-red-50 px-6 py-4 border-b border-red-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg text-red-800 flex items-center gap-2">
                  <FiActivity className="text-red-600" /> Critical Stock Levels
                </h3>
                <span className="bg-red-600 text-white text-sm font-black px-2 py-0.5 rounded-full">
                  {criticalStock.length} Items Low
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                {/* Search Bar */}
                <div className="relative w-full sm:w-64">
                  <FiSearch
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={12}
                  />
                  <input
                    type="text"
                    placeholder="Search alert list..."
                    className="w-full pl-8 pr-3 py-2 border border-red-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-red-200"
                    value={critSearchQuery}
                    onChange={(e) => setCritSearchQuery(e.target.value)}
                  />
                </div>

                {/* 🟢 NEW: Tab Buttons instead of Dropdown */}
                <div className="flex bg-slate-100 p-1 rounded-xl border border-red-100 w-full sm:w-auto">
                  <button
                    onClick={() => setCritTypeFilter("ALL")}
                    className={`flex-1 sm:flex-none px-4 py-1.5 text-sm font-black uppercase tracking-wider rounded-lg transition-all ${critTypeFilter === "ALL"
                      ? "bg-red-500 text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-200"
                      }`}
                  >
                    All Items
                  </button>
                  <button
                    onClick={() => setCritTypeFilter("RM")}
                    className={`flex-1 sm:flex-none px-4 py-1.5 text-sm font-black uppercase tracking-wider rounded-lg transition-all ${critTypeFilter === "RM"
                      ? "bg-red-500 text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-200"
                      }`}
                  >
                    Raw Material
                  </button>
                  <button
                    onClick={() => setCritTypeFilter("FG")}
                    className={`flex-1 sm:flex-none px-4 py-1.5 text-sm font-black uppercase tracking-wider rounded-lg transition-all ${critTypeFilter === "FG"
                      ? "bg-red-500 text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-200"
                      }`}
                  >
                    Finished Goods
                  </button>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-lg">
                <thead>
                  <tr className="bg-red-50/30 text-red-900/50 uppercase text-lg font-bold border-b border-red-50">
                    <th className="px-6 py-3">Item Details</th>
                    <th className="px-6 py-3">Current Stock</th>
                    <th className="px-6 py-3">Safety Level</th>
                    <th className="px-6 py-3">Deficit</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-red-50">
                  {criticalStock.map((item) => (
                    <tr
                      key={item._id}
                      className="hover:bg-red-50/40 transition-colors"
                    >
                      <td className="px-6 py-3">
                        <div className="font-bold text-slate-800">
                          {item.name}
                        </div>
                        <div
                          className={`text-md font-black uppercase flex items-center gap-1 ${item.type === "Raw Material"
                            ? "text-blue-500"
                            : "text-purple-500"
                            }`}
                        >
                          {item.type === "Raw Material" ? (
                            <FiBox size={10} />
                          ) : (
                            <FiLayers size={10} />
                          )}{" "}
                          {item.type}
                        </div>
                      </td>
                      <td className="px-6 py-3 font-mono font-bold text-red-600">
                        {item.currentVal.toFixed(2)} {item.unit}
                      </td>
                      <td className="px-6 py-3 font-mono text-slate-500">
                        {item.targetVal.toFixed(2)} {item.unit}
                      </td>
                      <td className="px-6 py-3 font-mono font-bold text-slate-700">
                        - {(item.targetVal - item.currentVal).toFixed(2)}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <button
                          onClick={() => handleRestock(item)}
                          className="text-xs font-bold bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 ml-auto shadow-md transition-all"
                        >
                          <FiRefreshCw /> Restock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {criticalStock.length === 0 && (
                <div className="p-12 text-center text-slate-400 italic text-sm">
                  No items matching current filters.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* VENDOR MODAL */}
        {showVendorModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h3 className="font-bold text-slate-900 text-lg">Add New Vendor</h3>
                <button
                  onClick={() => setShowVendorModal(false)}
                  className="p-2 hover:bg-slate-200 rounded-full transition-colors"
                >
                  <FiX />
                </button>
              </div>
              <form onSubmit={handleAddVendor} className="p-6 space-y-4">
                <div>
                  <label className="text-md font-bold text-slate-600 uppercase mb-1 block">
                    Vendor Name
                  </label>
                  <input
                    className="w-full border border-slate-200 p-3 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newVendor.name}
                    onChange={(e) =>
                      setNewVendor({ ...newVendor, name: e.target.value })
                    }
                    required
                    placeholder="e.g. A1 Trading Co."
                  />
                </div>
                <div>
                  <label className="text-md font-bold text-slate-600 uppercase mb-1 block">
                    Category
                  </label>
                  <div className="relative">
                    <select
                      className="w-full border border-slate-200 p-3 rounded-xl font-bold text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 outline-none appearance-none"
                      value={newVendor.category}
                      onChange={(e) =>
                        setNewVendor({ ...newVendor, category: e.target.value })
                      }
                    >
                      <option value="Material Supplier">
                        Material Supplier
                      </option>
                      <option value="Job Worker">Job Worker</option>
                      <option value="Full Service Factory">
                        Full Service Factory
                      </option>
                      <option value="Trading">Trading Partner</option>
                    </select>
                    <div className="absolute right-4 top-3.5 text-slate-400 pointer-events-none">
                      ▼
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-md font-bold text-slate-600 uppercase mb-1 block">
                      Phone
                    </label>
                    <input
                      className="w-full border border-slate-200 p-3 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                      value={newVendor.phone}
                      onChange={(e) =>
                        setNewVendor({ ...newVendor, phone: e.target.value })
                      }
                      placeholder="9876543210"
                    />
                  </div>
                  <div>
                    <label className="text-md font-bold text-slate-600 uppercase mb-1 block">
                      Email
                    </label>
                    <input
                      type="email"
                      className="w-full border border-slate-200 p-3 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                      value={newVendor.email}
                      onChange={(e) =>
                        setNewVendor({ ...newVendor, email: e.target.value })
                      }
                      placeholder="vendor@mail.com"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-md font-bold text-slate-600 uppercase mb-1 block">
                    Address
                  </label>
                  <textarea
                    rows="2"
                    className="w-full border border-slate-200 p-3 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                    value={newVendor.address}
                    onChange={(e) =>
                      setNewVendor({ ...newVendor, address: e.target.value })
                    }
                    placeholder="Shop 12, Industrial Area..."
                  />
                </div>
                <div>
                  <label className="text-md font-bold text-slate-600 uppercase mb-1 block">
                    GST Number
                  </label>
                  <input
                    className="w-full border border-slate-200 p-3 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newVendor.gst}
                    onChange={(e) =>
                      setNewVendor({ ...newVendor, gst: e.target.value })
                    }
                    placeholder="27ABCDE1234F1Z5"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowVendorModal(false)}
                    className="flex-1 bg-slate-100 text-slate-600 font-bold py-3.5 rounded-xl hover:bg-slate-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={isSubmittingVendor}
                    className={`flex-1 font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 ${isSubmittingVendor
                      ? "bg-slate-400"
                      : "bg-slate-900 hover:bg-slate-800"
                      } text-white`}
                  >
                    {isSubmittingVendor ? (
                      <>
                        <FiRefreshCw className="animate-spin" /> Saving...{" "}
                      </>
                    ) : (
                      "Save Vendor"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}