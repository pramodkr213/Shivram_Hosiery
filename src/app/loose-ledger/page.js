"use client";
import { useState, useEffect, useMemo } from "react";
import api from "@/utils/api";
import AuthGuard from "@/components/AuthGuard";
import { FiBox, FiFilter, FiSearch, FiAlertCircle, FiArrowRight, FiInfo, FiLayers, FiRefreshCw } from "react-icons/fi";

export default function LooseStockLedger() {
  const [rawMaterials, setRawMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchEverything();
  }, []);

  const fetchEverything = async () => {
    setLoading(true);
    try {
      // 🟢 FIX: Fetch BOTH Raw Materials and Finished Goods
      const [matRes, prodRes] = await Promise.all([
        api.get("/inventory/stock"),
        api.get("/products")
      ]);
      setRawMaterials(matRes.data || []);
      setProducts(prodRes.data || []);
    } catch (e) { 
      console.error("Fetch Error:", e); 
    } finally { 
      setLoading(false); 
    }
  };

  // 🟢 LOGIC: Combine both and filter only '-LOOSE' batches
  const looseLots = useMemo(() => {
    let extracted = [];
    const allItems = [...rawMaterials, ...products];

    allItems.forEach(item => {
      // Ensure we check batches inside the stock object
      const batches = item.stock?.batches || [];
      
      batches.forEach(b => {
        // Check if lotNumber exists and contains '-LOOSE'
        if (b.lotNumber && b.lotNumber.toUpperCase().includes('-LOOSE')) {
          extracted.push({
            itemName: item.name,
            itemId: item.materialId || item.sku || "N/A",
            unit: item.unit || "PCS",
            type: item.materialId ? "Raw Material" : "Finished Good",
            ...b
          });
        }
      });
    });
    // Sort by most recent first
    return extracted.sort((a, b) => new Date(b.addedAt || b.date) - new Date(a.addedAt || a.date));
  }, [rawMaterials, products]);

  const filtered = looseLots.filter(l => 
    l.itemName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    l.lotNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <AuthGuard requiredPermission="inventory">
      <div className="p-8 space-y-8 animate-in fade-in bg-white min-h-screen">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-slate-200 pb-8">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Loose Stock Ledger</h1>
            <p className="text-slate-500 text-sm font-medium">Tracking all pieces outside of standard box packaging.</p>
          </div>
          <div className="flex gap-3 w-full md:w-auto">
            <button onClick={fetchEverything} className="p-4 bg-slate-100 rounded-2xl hover:bg-slate-200 transition-colors">
                <FiRefreshCw className={loading ? "animate-spin" : ""} />
            </button>
            <div className="relative flex-1 md:w-80">
                <FiSearch className="absolute left-4 top-4 text-slate-400" />
                <input 
                type="text" 
                placeholder="Search Lot or Item..." 
                className="w-full pl-12 p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none focus:ring-4 focus:ring-orange-100 transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-orange-600 p-8 rounded-[2rem] shadow-xl shadow-orange-100 text-white">
                <p className="text-[10px] font-black uppercase opacity-60 tracking-widest">Active Loose Lots</p>
                <p className="text-5xl font-black mt-2 tracking-tighter">{looseLots.length}</p>
            </div>
            <div className="bg-slate-50 p-8 rounded-[2rem] border border-slate-200 flex flex-col justify-center">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Loose Quantity</p>
                <p className="text-5xl font-black text-slate-900 mt-2 tracking-tighter">
                    {looseLots.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0)} 
                    <span className="text-sm ml-2 font-bold opacity-30 uppercase tracking-normal">Total Pcs</span>
                </p>
            </div>
            <div className="bg-slate-900 p-8 rounded-[2rem] flex items-center gap-6 text-white shadow-xl">
                <div className="p-4 bg-orange-500 rounded-2xl shadow-lg shadow-orange-500/20"><FiInfo size={28}/></div>
                <p className="text-xs font-bold leading-relaxed">
                    Quantities here are live. QC rejections marked as <span className="text-orange-400">"Loose Lot"</span> are automatically deducted.
                </p>
            </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
              <tr>
                <th className="p-6">Inward Date</th>
                <th className="p-6">Item Specification</th>
                <th className="p-6">Lot Number</th>
                <th className="p-6 text-right">Current Qty</th>
                <th className="p-6 text-center">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="5" className="p-20 text-center text-slate-400 font-bold animate-pulse">Scanning Warehouse...</td></tr>
              ) : filtered.map((lot, idx) => (
                <tr key={idx} className="hover:bg-orange-50/20 transition-colors">
                  <td className="p-6 font-mono text-[10px] text-slate-400">
                    {new Date(lot.addedAt || lot.date).toLocaleDateString()}
                  </td>
                  <td className="p-6">
                    <p className="font-black text-slate-800 text-sm uppercase">{lot.itemName}</p>
                    <div className="flex gap-2 mt-1">
                        <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase">{lot.type}</span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase">Ref: {lot.itemId}</span>
                    </div>
                  </td>
                  <td className="p-6">
                    <span className="font-mono text-[11px] font-black text-orange-700 bg-orange-100 px-3 py-1.5 rounded-xl border border-orange-200 shadow-sm uppercase">
                      {lot.lotNumber}
                    </span>
                  </td>
                  <td className="p-6 text-right">
                    <p className="text-2xl font-black text-slate-900 leading-none">{lot.qty}</p>
                    <p className="text-[10px] text-slate-400 uppercase font-black mt-1 tracking-widest">{lot.unit}</p>
                  </td>
                  <td className="p-6 text-center">
                    {lot.qty > 0 ? (
                      <span className="text-[9px] font-black bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full uppercase border border-emerald-200">In Stock</span>
                    ) : (
                      <span className="text-[9px] font-black bg-slate-100 text-slate-400 px-3 py-1 rounded-full uppercase border border-slate-200">Exhausted</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && !loading && (
            <div className="p-24 text-center flex flex-col items-center">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                  <FiBox size={32} className="text-slate-200" />
                </div>
                <p className="text-slate-400 font-black uppercase text-xs tracking-widest">No loose pieces detected in inventory</p>
            </div>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}