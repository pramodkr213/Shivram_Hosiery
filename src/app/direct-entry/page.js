"use client";
import { useState, useEffect, useMemo } from "react";
import api from "@/utils/api";
import AuthGuard from "@/components/AuthGuard";
import {
    FiPlus, FiTrash2, FiSave, FiClock, FiSearch, FiArrowLeft, FiFilter, FiBox, FiPercent, FiChevronDown, FiX, FiFileText, FiCalendar, FiRefreshCw
} from "react-icons/fi";
import { useRouter } from "next/navigation";

export default function DirectStockEntryPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    // Data State
    const [vendors, setVendors] = useState([]);
    const [allItems, setAllItems] = useState([]);
    const [history, setHistory] = useState([]);
    const [searchResults, setSearchResults] = useState([]);
    const [searchingIndex, setSearchingIndex] = useState(null);

    // Form State
    const [selectedVendor, setSelectedVendor] = useState("");
    const [billNumber, setBillNumber] = useState("");
    const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);

    const [rows, setRows] = useState([
        {
            itemId: "", itemType: "Raw Material",
            noOfBoxes: "", qtyPerBox: "", looseQty: "",
            rate: 0, batch: "", gstEnabled: false, gstPercent: 18,
            searchQuery: "", isDropdownOpen: false
        }
    ]);

    const [searchTerm, setSearchTerm] = useState("");

    useEffect(() => {
        fetchInitialData();
    }, []);

    const fetchInitialData = async (isSilent = false) => {
        if (!isSilent) setRefreshing(true);
        try {
            const [vRes, mRes, pRes, hRes] = await Promise.all([
                api.get("/vendors"),
                api.get("/inventory/stock"),
                api.get("/products"),
                api.get("/procurement/direct-entry")
            ]);

            setVendors(vRes.data || []);
            // 🎯 Safety check for history to prevent .map() crashes
            setHistory(Array.isArray(hRes.data) ? hRes.data : []);

            const materials = (mRes.data || []).map(m => ({ ...m, type: 'Raw Material', label: `(RM) ${m.name}` }));
            const products = (pRes.data || []).map(p => ({ ...p, type: 'Finished Good', label: `(FG) ${p.name}` }));
            setAllItems([...materials, ...products]);

        } catch (e) {
            console.error("Data Fetch Error:", e);
            setHistory([]);
        } finally {
            setRefreshing(false);
        }
    };

    const vendorCategory = useMemo(() => {
        if (!Array.isArray(vendors)) return null;
        const found = vendors.find(v => v._id === selectedVendor);
        return found ? found.category : null;
    }, [selectedVendor, vendors]);

    const availableItemsForVendor = useMemo(() => {
        if (!vendorCategory || !Array.isArray(allItems)) return [];
        if (vendorCategory === "Material Supplier") {
            return allItems.filter(item => item.type === "Raw Material");
        }
        if (vendorCategory === "Trading" || vendorCategory === "Full Service Factory") {
            return allItems.filter(item => item.type === "Finished Good");
        }
        return allItems;
    }, [vendorCategory, allItems]);

    const handleRowChange = (index, field, value) => {
        const newRows = [...rows];
        if (field === 'gstEnabled') {
            newRows[index].gstEnabled = !newRows[index].gstEnabled;
        } else {
            newRows[index][field] = value;
        }

        if (field === 'searchQuery') {
            // 🎯 Reset itemId if user starts typing manually
            newRows[index].itemId = "";
            const filtered = availableItemsForVendor.filter(i =>
                i.name.toLowerCase().includes(value.toLowerCase())
            );
            setSearchResults(filtered);
            setSearchingIndex(index);
            newRows[index].isDropdownOpen = true;
        }

        setRows(newRows);
    };

    const selectItemForRow = (index, item) => {
        const newRows = [...rows];
        newRows[index].itemId = item._id;
        newRows[index].itemType = item.type;
        newRows[index].rate = item.costPerUnit || item.sellingPrice || 0;
        newRows[index].searchQuery = item.name;
        newRows[index].isDropdownOpen = false;
        setRows(newRows);
        setSearchResults([]);
        setSearchingIndex(null);
    };

    const addRow = () => {
        setRows([...rows, {
            itemId: "", itemType: "Raw Material",
            noOfBoxes: "", qtyPerBox: "", looseQty: "",
            rate: 0, batch: "", gstEnabled: false, gstPercent: 18,
            searchQuery: "", isDropdownOpen: false
        }]);
    };

    const removeRow = (index) => {
        if (rows.length === 1) return;
        setRows(rows.filter((_, i) => i !== index));
    };

    const getRowQty = (row) => {
        return (Number(row.noOfBoxes || 0) * Number(row.qtyPerBox || 0)) + Number(row.looseQty || 0);
    };

    const getLineTotal = (row) => {
        const calculatedQty = getRowQty(row);
        const subtotal = calculatedQty * Number(row.rate || 0);
        if (row.gstEnabled) {
            return subtotal + (subtotal * (Number(row.gstPercent || 0) / 100));
        }
        return subtotal;
    };

    const calculateTotal = () => {
        return rows.reduce((acc, row) => acc + getLineTotal(row), 0);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedVendor) return alert("Please select a vendor");
        if (!billNumber) return alert("Please enter the Bill / Invoice Number.");

        // 🎯 MANDATORY CHECKS: Selection and Quantity
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row.itemId) return alert(`Row ${i + 1}: Please select a product from the dropdown results.`);
            if (getRowQty(row) <= 0) return alert(`Row ${i + 1}: Quantity must be greater than zero.`);
        }

        setLoading(true);
        try {
            const payload = rows.map(row => ({
                itemId: row.itemId,
                searchQuery: row.searchQuery,
                itemType: row.itemType,
                qty: getRowQty(row),
                breakdown: {
                    noOfBoxes: row.noOfBoxes,
                    qtyPerBox: row.qtyPerBox,
                    looseQty: row.looseQty
                },
                rate: row.rate,
                batch: row.batch,
                gstEnabled: row.gstEnabled,
                gstPercent: row.gstPercent,
                totalAmount: getLineTotal(row)
            }));

            await api.post("/procurement/direct-entry", {
                vendorId: selectedVendor,
                billNumber,
                receivedDate: entryDate,
                items: payload
            });

            alert("✅ Stock Entry recorded successfully!");

            // Reset state
            setRows([{ itemId: "", itemType: "Raw Material", noOfBoxes: "", qtyPerBox: "", looseQty: "", rate: 0, batch: "", gstEnabled: false, gstPercent: 18, searchQuery: "", isDropdownOpen: false }]);
            setSelectedVendor("");
            setBillNumber("");

            // Refresh History
            await fetchInitialData(true);

        } catch (error) {
            alert("Error: " + (error.response?.data?.msg || error.message));
        } finally {
            setLoading(false);
        }
    };

    const filteredHistory = useMemo(() => {
        if (!Array.isArray(history)) return [];
        if (!searchTerm) return history;
        return history.filter(h =>
            (h.itemName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
            (h.vendor_id?.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
            (h.billNumber || "").toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [history, searchTerm]);

    return (
        <AuthGuard requiredPermission="procurement">
            <div className="space-y-8 pl-7 animate-in fade-in pb-20">

                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-6">
                    <div className="flex items-center gap-4">
                        <div>
                            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Direct Stock Entry</h1>
                            <p className="text-slate-700 text-md font-bold">Record inward stock directly with mandatory bill and quantity checks.</p>
                        </div>
                    </div>
                    <button onClick={() => fetchInitialData()} className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all">
                        <FiRefreshCw className={refreshing ? "animate-spin" : ""} />
                    </button>
                </div>

                {/* ENTRY FORM */}
                <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-900 p-6 flex justify-between items-center">
                        <h3 className="font-bold text-white flex items-center gap-2 uppercase tracking-wide text-lg">
                            <div className="w-2 h-4 bg-blue-500 rounded-full"></div> New Entry
                        </h3>
                    </div>

                    <form onSubmit={handleSubmit} className="p-8 space-y-8">

                        {/* 🎯 Bill Details Header */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-slate-50 p-6 rounded-2xl border border-slate-100">
                            <div>
                                <label className="block text-md font-bold text-slate-700 uppercase mb-2 text-left">1. Vendor Source</label>
                                <select
                                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-800 outline-none focus:ring-4 focus:ring-blue-50"
                                    value={selectedVendor}
                                    onChange={(e) => setSelectedVendor(e.target.value)}
                                    required
                                >
                                    <option value="">-- Choose Vendor --</option>
                                    {Array.isArray(vendors) && vendors.map(v => (
                                        <option key={v._id} value={v._id}>{v.name} ({v.category})</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-md font-bold text-slate-700 uppercase mb-2 flex items-center gap-1 text-left">
                                    <FiFileText /> 2. Bill / Invoice Number
                                </label>
                                <input
                                    type="text"
                                    placeholder="INV-XXXX"
                                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-800 outline-none focus:ring-4 focus:ring-blue-50"
                                    value={billNumber}
                                    onChange={(e) => setBillNumber(e.target.value)}
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-md font-bold text-slate-700 uppercase mb-2 flex items-center gap-1 text-left">
                                    <FiCalendar /> 3. Select Inward Date
                                </label>
                                <input
                                    type="date"
                                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-medium text-slate-800 outline-none focus:ring-4 focus:ring-blue-50"
                                    value={entryDate}
                                    onChange={(e) => setEntryDate(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="border border-slate-100 rounded-2xl overflow-hidden shadow-inner overflow-x-auto">
                            <table className="w-full text-left text-md min-w-[1000px]">
                                <thead className="bg-slate-50 text-slate-800 font-semibold text-md uppercase tracking-wide border-b">
                                    <tr>
                                        <th className="p-5 w-[25%]">Product (Must Select from List)</th>
                                        <th className="p-5 w-[10%] text-center">Batch</th>
                                        <th className="p-5 w-[8%] text-center">Boxes</th>
                                        <th className="p-5 w-[8%] text-center">Qty/Box</th>
                                        <th className="p-5 w-[8%] text-center bg-orange-50/50">Loose</th>
                                        <th className="p-5 w-[10%] text-right">Rate</th>
                                        <th className="p-5 w-[10%] text-center">GST</th>
                                        <th className="p-5 w-[12%] text-right">Row Total</th>
                                        <th className="p-5 w-[4%]"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50 bg-white">
                                    {rows.map((row, index) => (
                                        <tr key={index} className="hover:bg-slate-50 transition-colors group">
                                            <td className="p-4 relative">
                                                <input
                                                    type="text"
                                                    className={`w-full p-3 rounded-xl font-medium text-md outline-none border transition-all ${row.itemId ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-300'}`}
                                                    placeholder="Search & pick product..."
                                                    value={row.searchQuery}
                                                    autoComplete="off"
                                                    onChange={(e) => handleRowChange(index, 'searchQuery', e.target.value)}
                                                    onFocus={() => handleRowChange(index, 'isDropdownOpen', true)}
                                                    onBlur={() => setTimeout(() => handleRowChange(index, 'isDropdownOpen', false), 250)}
                                                    required
                                                />
                                                {row.isDropdownOpen && searchResults.length > 0 && searchingIndex === index && (
                                                    <div className="absolute z-[100] w-full left-0 mt-1 bg-white border border-slate-200 rounded-2xl shadow-2xl max-h-60 overflow-y-auto">
                                                        {searchResults.map((item) => (
                                                            <button
                                                                key={item._id}
                                                                type="button"
                                                                onClick={() => selectItemForRow(index, item)}
                                                                className="w-full text-left p-3 hover:bg-blue-600 hover:text-white border-b border-slate-50 last:border-0 flex flex-col transition-colors"
                                                            >
                                                                <span className="font-bold text-md">{item.name}</span>
                                                                <span className="text-md font-bold uppercase opacity-70">{item.type}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>

                                            <td className="p-4">
                                                <input type="text" className="w-full p-2 bg-slate-50 rounded-lg font-mono text-md text-center" placeholder="BATCH" value={row.batch} onChange={(e) => handleRowChange(index, 'batch', e.target.value)} />
                                            </td>

                                            <td className="p-4">
                                                <input type="number" placeholder="0" className="w-full p-2 bg-slate-50 rounded-lg font-bold text-center" value={row.noOfBoxes} onChange={(e) => handleRowChange(index, 'noOfBoxes', e.target.value)} />
                                            </td>
                                            <td className="p-4">
                                                <input type="number" placeholder="0" className="w-full p-2 bg-slate-50 rounded-lg font-bold text-center" value={row.qtyPerBox} onChange={(e) => handleRowChange(index, 'qtyPerBox', e.target.value)} />
                                            </td>
                                            <td className="p-4 bg-orange-50/30">
                                                <input type="number" placeholder="0" className="w-full p-2 bg-white border border-orange-100 rounded-lg font-bold text-center text-orange-700" value={row.looseQty} onChange={(e) => handleRowChange(index, 'looseQty', e.target.value)} />
                                            </td>

                                            <td className="p-4">
                                                <input type="number" className="w-full p-2 bg-slate-50 rounded-lg font-bold text-right" value={row.rate} onChange={(e) => handleRowChange(index, 'rate', e.target.value)} required />
                                            </td>

                                            <td className="p-4 text-center">
                                                <div className="flex items-center justify-center gap-1">
                                                    <input type="checkbox" className="w-4 h-4 rounded border-slate-300" checked={row.gstEnabled} onChange={() => handleRowChange(index, 'gstEnabled')} />
                                                    {row.gstEnabled && <input type="number" className="w-10 p-1 bg-blue-50 text-[10px] font-bold text-center rounded outline-none" value={row.gstPercent} onChange={(e) => handleRowChange(index, 'gstPercent', e.target.value)} />}
                                                </div>
                                            </td>

                                            <td className="p-4 text-right">
                                                <div className="font-mono font-bold text-slate-900 text-sm">₹{getLineTotal(row).toLocaleString()}</div>
                                                <div className={`text-xs font-bold uppercase ${getRowQty(row) > 0 ? 'text-emerald-500' : 'text-slate-300'}`}>Qty: {getRowQty(row)}</div>
                                            </td>

                                            <td className="p-4 text-center">
                                                <button type="button" onClick={() => removeRow(index)} className="text-slate-300 hover:text-red-500 transition-colors"><FiTrash2 size={16} /></button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <div className="p-4 bg-slate-50 border-t border-slate-100">
                                <button type="button" onClick={addRow} disabled={!selectedVendor} className="text-md font-bold uppercase tracking-wide text-blue-600 flex items-center gap-2 px-4 py-2 rounded-xl transition-all hover:bg-white disabled:opacity-50">
                                    <FiPlus /> Add Line Item
                                </button>
                            </div>
                        </div>

                        {/* Footer Totals */}
                        <div className="flex justify-end items-center gap-10 pt-6">
                            <div className="text-right">
                                <p className="text-lg text-slate-800 font-bold uppercase tracking-wide">Grand Total (Payable)</p>
                                <p className="text-3xl font-bold text-slate-900 tracking-tight">₹{calculateTotal().toLocaleString()}</p>
                            </div>
                            <button type="submit" disabled={loading || !selectedVendor} className="bg-slate-900 text-white px-12 py-5 rounded-2xl font-bold uppercase text-lg tracking-wide shadow-2xl hover:bg-black transition-all disabled:bg-slate-300 active:scale-95">
                                {loading ? 'Processing...' : 'Confirm Stock Entry'}
                            </button>
                        </div>
                    </form>
                </div>

                {/* 🟢 HISTORY SECTION */}
                <div className="space-y-4 pt-10 border-t border-slate-100">
                    <div className="flex justify-between items-end">
                        <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2 uppercase tracking-tight">
                            <FiClock className="text-blue-500" /> Transaction History
                        </h3>
                        <div className="relative w-80">
                            <FiSearch className="absolute left-4 top-3.5 text-slate-400" />
                            <input type="text" placeholder="Search bill or item..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-12 p-3.5 bg-white border border-slate-200 rounded-2xl text-xs font-bold focus:ring-4 focus:ring-blue-50 outline-none shadow-sm" />
                        </div>
                    </div>

                    <div className="bg-white border border-slate-100 rounded-3xl shadow-sm overflow-hidden min-h-[300px]">
                        <div className="max-h-[500px] overflow-y-auto">
                            <table className="w-full text-left text-sm border-collapse">
                                <thead className="bg-slate-50 text-slate-900 font-semibold text-lg uppercase tracking-wide sticky top-0 z-10 border-b">
                                    <tr>
                                        <th className="p-5">Inward Date</th>
                                        <th className="p-5">Bill / Invoice</th>
                                        <th className="p-5">Specification</th>
                                        <th className="p-5">Vendor Source</th>
                                        <th className="p-5 text-right">Inward Qty</th>
                                        <th className="p-5 text-right">Value (Gross)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filteredHistory.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="p-20 text-center text-slate-600 font-bold italic">No transactions found in logs.</td>
                                        </tr>
                                    ) : (
                                        filteredHistory.map((h) => (
                                            <tr key={h._id} className="hover:bg-slate-50 transition-colors">
                                                <td className="p-5 text-slate-800 font-mono text-lg">
                                                    {new Date(h.receivedDate || h.created_at || h.createdAt).toLocaleDateString()}
                                                </td>
                                                <td className="p-5 font-bold text-blue-600 text-lg uppercase">
                                                    {h.billNumber || 'DIRECT'}
                                                </td>
                                                <td className="p-5">
                                                    <div className="font-bold text-slate-800 text-lg">{h.itemName}</div>
                                                    <div className="text-lg font-bold text-blue-500 uppercase mt-1">{h.itemType}</div>
                                                </td>
                                                <td className="p-5 text-slate-800 font-bold text-lg uppercase">
                                                    {h.vendor_id?.name || 'Manual'}
                                                </td>
                                                <td className="p-5 text-right">
                                                    <span className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-lg font-mono font-black text-md">+{h.receivedQty}</span>
                                                </td>
                                                <td className="p-5 text-right font-bold text-slate-900 text-lg">
                                                    ₹{(h.totalAmount || 0).toLocaleString()}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </AuthGuard>
    );
}