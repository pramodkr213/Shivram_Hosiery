"use client";
import { useState, useEffect, useMemo } from "react";
import api from "@/utils/api";
import AuthGuard from "@/components/AuthGuard";
import { 
  FiSearch, FiRotateCcw, FiPlus, FiTrash2, FiSave, FiInfo, FiUser, FiBox, FiActivity, 
  FiTruck, FiArrowUpRight, FiArrowDownLeft, FiTool 
} from "react-icons/fi";

export default function SmartReturnsManagement() {
  const [activeTab, setActiveTab] = useState("CUSTOMER"); 
  const [subType, setSubType] = useState("DIRECT"); 
  
  const [allProducts, setAllProducts] = useState([]);
  const [allMaterials, setAllMaterials] = useState([]);
  const [allClients, setAllClients] = useState([]);
  const [allVendors, setAllVendors] = useState([]);
  
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [showResults, setShowResults] = useState(false);

  const [items, setItems] = useState([
    { productId: "", productName: "", sku: "", qty: 0, reason: "", condition: "Good", itemType: "Finished Good" }
  ]);
  const [submitting, setSubmitting] = useState(false);

  // 1. SAFE DATA FETCHING
  const fetchData = async () => {
    try {
      const pRes = await api.get("/products"); setAllProducts(pRes?.data || []);
      const mRes = await api.get("/inventory/stock"); setAllMaterials(mRes?.data || []);
      const cRes = await api.get("/sales/clients?limit=1000"); 
      const clientData = cRes?.data?.data || cRes?.data || [];
      setAllClients(Array.isArray(clientData) ? clientData : []);
      
      try {
        const vRes = await api.get("/procurement/vendors"); setAllVendors(vRes?.data || []);
      } catch(e) {
        const vRes2 = await api.get("/vendors"); setAllVendors(vRes2?.data || []);
      }
    } catch (e) { console.error("Data fetch error", e.message); }
  };

  const fetchHistory = async () => {
    try {
      setLoadingHistory(true);
      const res = await api.get("/returns/history");
      setHistory(Array.isArray(res?.data) ? res.data : []);
    } catch (err) { console.error("History load error"); } finally { setLoadingHistory(false); }
  };

  useEffect(() => { fetchData(); fetchHistory(); }, []);

  // 2. 🛡️ SAFE ENTITY FILTER (Fixes the 'name' error)
  const filteredEntities = useMemo(() => {
    if (!searchQuery || typeof searchQuery !== 'string') return [];
    
    const query = searchQuery.toLowerCase();
    let baseList = [];

    if (activeTab === "CUSTOMER") {
      baseList = subType === "DIRECT" ? (allClients || []) : (allVendors || []).filter(v => v?.category === "Job Worker");
    } else {
      baseList = allVendors || [];
    }

    return baseList.filter(e => 
      e?.name && typeof e.name === 'string' && e.name.toLowerCase().includes(query)
    ).slice(0, 5);
  }, [activeTab, subType, searchQuery, allClients, allVendors]);

  // 3. 🛡️ SAFE ITEM CONTEXT
  const availableItemsForSelection = useMemo(() => {
    const products = allProducts || [];
    const materials = allMaterials || [];
    if (activeTab === "CUSTOMER" && subType === "JOBWORKER") return materials;
    if (activeTab === "CUSTOMER" && subType === "DIRECT") return products;
    if (activeTab === "VENDOR" && selectedEntity) {
      const rmCats = ['Fabric', 'Accessories', 'Trims', 'Yarn', 'Material Supplier', 'Raw Material'];
      if (rmCats.includes(selectedEntity?.category)) return materials;
    }
    return products;
  }, [activeTab, subType, selectedEntity, allProducts, allMaterials]);

  const handleItemChange = (index, field, value) => {
    const updated = [...items];
    if (field === "productName") {
      const match = (availableItemsForSelection || []).find(p => p?.name === value);
      if (match) {
        updated[index].productId = match._id;
        updated[index].sku = match.sku || match.code || "N/A";
        updated[index].itemType = (match.unit || (activeTab === "CUSTOMER" && subType === "JOBWORKER")) ? "Raw Material" : "Finished Good"; 
      }
    }
    updated[index][field] = value;
    setItems(updated);
  };

  const handleAddRow = () => {
    setItems([...items, { 
      productId: "", productName: "", sku: "", qty: 0, reason: "", condition: "Good", 
      itemType: (activeTab === "CUSTOMER" && subType === "JOBWORKER") ? "Raw Material" : "Finished Good" 
    }]);
  };

  const handleSubmit = async () => {
    if (!selectedEntity?.name) return alert("Please select a valid Customer/Vendor first.");
    const validItems = items.filter(i => i.productId && i.qty > 0);
    if (validItems.length === 0) return alert("Please add at least one item with a quantity.");

    // Store name locally so the alert works after state reset
    const entityName = selectedEntity.name;
    setSubmitting(true);
    
    try {
      await api.post("/returns/request", {
        type: activeTab,
        subType: subType, 
        customerName: entityName,
        entityId: selectedEntity._id,
        items: validItems.map(i => ({ ...i, returnQty: i.qty })),
        directEntry: true
      });
      
      alert(`✅ Success: Stock levels updated for ${entityName}.`);
      
      // Reset everything safely
      setItems([{ productId: "", productName: "", sku: "", qty: 0, reason: "", condition: "Good", itemType: "Finished Good" }]);
      setSelectedEntity(null);
      setSearchQuery("");
      fetchHistory();
    } catch (err) { 
      alert("Submission Failed: " + (err.response?.data?.msg || err.message)); 
    } finally { setSubmitting(false); }
  };

  return (
    <AuthGuard requiredPermission="sales_orders">
      <div className="max-w-7xl mx-auto p-8 space-y-8 animate-in fade-in duration-500">
        
        {/* HEADER & TOP TABS */}
        <div className="flex flex-col lg:flex-row justify-between items-center gap-4">
            <h1 className="text-3xl font-black text-slate-900 flex items-center gap-3">
              <FiRotateCcw className="text-blue-600" /> INVENTORY ADJUSTMENT
            </h1>
            <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
                <button onClick={() => { setActiveTab("CUSTOMER"); setSubType("DIRECT"); setSelectedEntity(null); setSearchQuery(""); }}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'CUSTOMER' ? 'bg-white shadow-sm text-emerald-600' : 'text-slate-500'}`}>
                  <FiArrowDownLeft /> INWARD (RESTOCK)
                </button>
                <button onClick={() => { setActiveTab("VENDOR"); setSubType("DIRECT"); setSelectedEntity(null); setSearchQuery(""); }}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'VENDOR' ? 'bg-white shadow-sm text-red-600' : 'text-slate-500'}`}>
                  <FiArrowUpRight /> OUTWARD (DEDUCT)
                </button>
            </div>
        </div>

        {/* INWARD SUB-TYPE SELECTOR */}
        {activeTab === "CUSTOMER" && (
            <div className="flex justify-center gap-2">
                <button onClick={() => { setSubType("DIRECT"); setSelectedEntity(null); setSearchQuery(""); }} className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${subType === 'DIRECT' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-white text-slate-400 border'}`}>Customer Return (FG)</button>
                <button onClick={() => { setSubType("JOBWORKER"); setSelectedEntity(null); setSearchQuery(""); }} className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${subType === 'JOBWORKER' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-white text-slate-400 border'}`}>Jobworker Return (RM)</button>
            </div>
        )}

        {/* STEP 1: ENTITY SEARCH (Fixes potential crash by checking selectedEntity?.name) */}
        <div className={`bg-white p-8 rounded-[2.5rem] border-2 shadow-xl relative transition-all ${activeTab === 'CUSTOMER' ? (subType === 'JOBWORKER' ? 'border-indigo-100' : 'border-emerald-100') : 'border-red-100'}`}>
          <div className="flex justify-between items-center mb-4">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              1. Select {subType === "JOBWORKER" ? "Jobworker" : (activeTab === "CUSTOMER" ? "Customer" : "Supplier")}
            </label>
            {selectedEntity?.category && (
              <span className="text-[10px] bg-slate-900 text-white px-3 py-1 rounded-full font-black uppercase">{selectedEntity.category}</span>
            )}
          </div>
          <div className="relative">
            <FiSearch className="absolute left-5 top-4 text-slate-400" size={18} />
            <input type="text" placeholder="Search by name..." className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold outline-none focus:ring-4 focus:ring-blue-50 transition-all" value={searchQuery || ""} onChange={(e) => { setSearchQuery(e.target.value); setShowResults(true); }} />
            {showResults && searchQuery?.length > 0 && (
                <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-top-2 max-h-64 overflow-y-auto">
                    {filteredEntities.length > 0 ? filteredEntities.map(e => (
                        <button key={e?._id} type="button" onClick={() => { setSelectedEntity(e); setSearchQuery(e?.name || ""); setShowResults(false); }} className="w-full p-4 text-left hover:bg-slate-50 font-bold text-slate-700 border-b last:border-0 flex justify-between items-center transition-colors">
                            <span>{e?.name || "Unknown"}</span>
                            <span className="text-[9px] text-slate-400 uppercase font-black">{e?.category || "Regular"}</span>
                        </button>
                    )) : (
                        <div className="p-4 text-center text-slate-400 text-xs italic">No matching records found.</div>
                    )}
                </div>
            )}
          </div>
        </div>

        {/* STEP 2: ITEMS TABLE */}
        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-2xl overflow-hidden">
             <div className={`p-8 text-white flex justify-between items-center transition-colors duration-500 ${subType === 'JOBWORKER' ? 'bg-indigo-900' : (activeTab === 'VENDOR' ? 'bg-red-900' : 'bg-slate-900')}`}>
                <h3 className="text-xl font-black flex items-center gap-2">
                    {subType === "JOBWORKER" ? <FiTool /> : <FiBox />} 
                    Step 2: Items to Process
                </h3>
                <button type="button" onClick={handleAddRow} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2 transition-all active:scale-95 shadow-lg">
                    <FiPlus /> Add Row
                </button>
             </div>

             <div className="overflow-x-auto">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                     <tr><th className="p-6">Item Name</th><th className="p-6 text-center w-32">Qty</th><th className="p-6">Type</th><th className="p-6">Reason</th><th className="p-6 text-center">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {items.map((item, idx) => (
                       <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                         <td className="p-6">
                            <input list={`list-${idx}`} type="text" placeholder="Search..." value={item?.productName || ""} onChange={(e) => handleItemChange(idx, "productName", e.target.value)} className="w-full p-3 bg-white border border-slate-200 rounded-xl font-bold text-sm outline-none focus:border-blue-400" />
                            <datalist id={`list-${idx}`}>
                                {(availableItemsForSelection || []).map(p => <option key={p?._id} value={p?.name}>{p?.sku || p?.code}</option>)}
                            </datalist>
                         </td>
                         <td className="p-6">
                            <input type="number" min="1" className={`w-full p-3 rounded-xl text-center font-black outline-none border ${activeTab === 'CUSTOMER' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'}`} value={item?.qty || 0} onChange={(e) => handleItemChange(idx, "qty", parseInt(e.target.value) || 0)} />
                         </td>
                         <td className="p-6"><span className="text-[10px] font-black uppercase text-slate-400 bg-slate-100 px-2 py-1 rounded">{item?.itemType || "FG"}</span></td>
                         <td className="p-6"><input type="text" placeholder="Notes..." className="w-full p-3 bg-white border border-slate-200 rounded-xl font-bold text-xs" value={item?.reason || ""} onChange={(e) => handleItemChange(idx, "reason", e.target.value)} /></td>
                         <td className="p-6 text-center"><button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-slate-300 hover:text-red-500 transition-colors"><FiTrash2 size={18} /></button></td>
                       </tr>
                     ))}
                  </tbody>
               </table>
             </div>

             <div className="p-10 bg-slate-50 border-t flex justify-between items-center">
                <p className="text-xs font-bold italic text-slate-500 flex items-center gap-2"><FiInfo /> Stock adjustment will be committed immediately.</p>
                <button onClick={handleSubmit} disabled={submitting} className={`px-14 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl transition-all active:scale-95 flex items-center gap-2 ${subType === 'JOBWORKER' ? 'bg-indigo-600 text-white' : (activeTab === 'CUSTOMER' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white')}`}>
                  {submitting ? "Processing..." : <><FiSave className="inline mr-2" /> Confirm Adjustment</>}
                </button>
             </div>
        </div>

        {/* LOG HISTORY */}
        <div className="space-y-6 pt-10">
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2"><FiActivity className="text-blue-600" /> Recent Adjustments Log</h2>
          <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                <tr><th className="p-6">Date</th><th className="p-6">Type</th><th className="p-6">Entity</th><th className="p-6 text-center">Items</th><th className="p-6">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.length > 0 ? history.map((req) => (
                  <tr key={req?._id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-6 text-slate-500 font-bold">{req?.createdAt ? new Date(req.createdAt).toLocaleDateString() : 'N/A'}</td>
                    <td className="p-6"><span className={`px-2 py-1 rounded-full text-[9px] font-black uppercase ${req?.type === 'VENDOR' ? 'bg-red-100 text-red-700' : (req?.subType === 'JOBWORKER' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700')}`}>{req?.type} {req?.subType !== 'DIRECT' ? `(${req?.subType})` : ''}</span></td>
                    <td className="p-6 font-bold text-slate-800 uppercase">{req?.customerName || "System Entry"}</td>
                    <td className="p-6 text-center font-bold text-slate-500">{req?.items?.length || 0}</td>
                    <td className="p-6 text-slate-400 italic text-[10px] font-black uppercase">{req?.qcStatus || "DONE"}</td>
                  </tr>
                )) : (
                    <tr><td colSpan="5" className="p-10 text-center text-slate-400 italic">No activity logged.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}