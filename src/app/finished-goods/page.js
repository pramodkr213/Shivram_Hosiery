"use client";
import { useState, useEffect } from "react";
import AuthGuard from "@/components/AuthGuard";
import api from "@/utils/api";
import { FiBox, FiSearch, FiLayers, FiRefreshCw, FiAlertCircle } from "react-icons/fi";

export default function FinishedGoodsPage() {
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchStock();
  }, []);

  const fetchStock = async () => {
    setLoading(true);
    try {
      // Calling the same endpoint as your Inventory Page
      const res = await api.get("/products"); 
      setStock(res.data || []);
    } catch (error) {
      console.error("Error fetching stock:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredStock = stock.filter(item => 
    item.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <AuthGuard requiredPermission="inventory">
      <div className="space-y-6 ml-6 animate-in fade-in duration-500">
        
        {/* HEADER */}
        <div className="flex items-center justify-between py-2">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Finished Goods Stock</h1>
            <p className="text-slate-500 text-sm">Real-time availability synced with master inventory.</p>
          </div>
          <button 
            onClick={fetchStock}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 font-bold hover:bg-slate-50 shadow-sm transition-all active:scale-95"
          >
            <FiRefreshCw className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* SEARCH */}
        <div className="relative">
          <FiSearch className="absolute left-4 top-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search SKU or Product Name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 p-3.5 bg-white border border-slate-200 rounded-2xl font-medium outline-none focus:ring-4 focus:ring-blue-50 shadow-sm transition-all"
          />
        </div>

        {/* TABLE */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50/50 text-slate-400 font-bold uppercase text-[11px] tracking-widest border-b border-slate-100">
              <tr>
                <th className="p-5">SKU / Code</th>
                <th className="p-5">Product Details</th>
                <th className="p-5">Fabric & Color</th>
                <th className="p-5 text-right">Available Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan="4" className="p-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-slate-400 font-bold">Fetching Live Stock...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredStock.length === 0 ? (
                <tr>
                  <td colSpan="4" className="p-20 text-center text-slate-400">
                    <FiBox size={40} className="mx-auto mb-4 opacity-20" />
                    <p className="font-medium">No stock records found.</p>
                  </td>
                </tr>
              ) : (
                filteredStock.map((item) => {
                  // 🟢 EXACT LOGIC FROM YOUR INVENTORY PAGE:
                  // Prioritize 'stock.current', then 'stock.warehouse'
                  const finalQty = Number(item.stock?.current || item.stock?.warehouse || 0);

                  return (
                    <tr key={item._id} className="hover:bg-blue-50/30 transition-all group">
                      <td className="p-5">
                        <span className="font-mono font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-lg border border-blue-100">
                          {item.sku || "N/A"}
                        </span>
                      </td>
                      <td className="p-5">
                        <div className="font-bold text-slate-800 text-base">{item.name}</div>
                        <div className="text-[11px] text-slate-400 font-bold uppercase mt-0.5">{item.category || "LOWER"}</div>
                      </td>
                      <td className="p-5">
                        <div className="flex flex-wrap gap-2">
                          {item.fabricType && (
                            <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md text-[10px] font-black uppercase">
                              {item.fabricType}
                            </span>
                          )}
                          {item.color && (
                            <span className="px-2.5 py-1 bg-white border border-slate-200 text-slate-700 rounded-md text-[10px] font-black uppercase shadow-sm">
                              {item.color}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-5 text-right">
                        <div className="flex flex-col items-end">
                          <div className={`text-xl font-black ${finalQty > 0 ? 'text-slate-900' : 'text-rose-500'}`}>
                            {/* Format with 2 decimals to match your Inventory Screen (12.00) */}
                            {finalQty.toFixed(2)}
                            <span className="ml-1.5 text-xs text-slate-400 font-bold">PCS</span>
                          </div>
                          
                          {finalQty === 0 && (
                            <span className="text-[10px] font-bold text-rose-400 flex items-center gap-1 mt-1 uppercase">
                              <FiAlertCircle /> Out of Stock
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AuthGuard>
  );
}