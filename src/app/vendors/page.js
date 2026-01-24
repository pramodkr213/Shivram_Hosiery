"use client";
import { useState, useEffect } from "react";
import api from "@/utils/api";
import AuthGuard from "@/components/AuthGuard";
import {
  FiUser,
  FiPlus,
  FiX,
  FiTrash2,
  FiPhone,
  FiMail,
  FiMapPin,
  FiSearch,
  FiRefreshCw,
  FiFilter,
  FiLayers,
} from "react-icons/fi";

export default function VendorListPage() {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  // 🟢 NEW: State for Category Filtering
  const [selectedCategory, setSelectedCategory] = useState("ALL"); 
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [isSubmittingVendor, setIsSubmittingVendor] = useState(false);

  // Vendor Form State
  const [newVendor, setNewVendor] = useState({
    name: "",
    category: "Material Supplier",
    phone: "",
    email: "",
    gst: "",
    address: "",
  });

  useEffect(() => {
    fetchVendors();
  }, []);

  const fetchVendors = async () => {
    setLoading(true);
    try {
      const res = await api.get("/vendors");
      setVendors(res.data);
    } catch (e) {
      console.error("Error fetching vendors:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleAddVendor = async (e) => {
    e.preventDefault();
    setIsSubmittingVendor(true);
    try {
      await api.post("/vendors", newVendor);
      alert("Vendor Added Successfully! ✅");
      setShowVendorModal(false);
      setNewVendor({
        name: "",
        category: "Material Supplier",
        phone: "",
        email: "",
        gst: "",
        address: "",
      });
      fetchVendors();
    } catch (error) {
      alert("Error adding vendor");
    } finally {
      setIsSubmittingVendor(false);
    }
  };

  const deleteVendor = async (id) => {
    if (!confirm("Are you sure you want to delete this vendor? This cannot be undone.")) return;
    try {
      await api.delete(`/vendors/${id}`);
      fetchVendors();
    } catch (error) {
      alert("Error deleting vendor");
    }
  };

  // 🟢 UPDATED: Filtering logic now handles both search query AND category selection
  const filteredVendors = vendors.filter((v) => {
    const matchesSearch = v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         v.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "ALL" || v.category === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });

  return (
    <AuthGuard requiredPermission="procurement">
      <div className="space-y-8 ml-7 animate-in fade-in">
        
        {/* HEADER SECTION */}
        <div className="border-b border-slate-200 pb-6 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <FiUser className="text-blue-600" /> Vendor Management
            </h1>
            <p className="text-slate-500 mt-2 font-medium">
              View and manage all Material Suppliers, Job Workers, and Partners.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={fetchVendors}
              className="p-3 text-slate-400 hover:text-blue-600 bg-white border border-slate-200 rounded-xl transition-all"
              title="Refresh List"
            >
              <FiRefreshCw className={loading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={() => setShowVendorModal(true)}
              className="flex items-center gap-2 bg-slate-900 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
            >
              <FiPlus /> Add New Vendor
            </button>
          </div>
        </div>

        {/* SEARCH & FILTERS SECTION */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center">
          {/* Search Input */}
          <div className="relative flex-[2] w-full">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text"
              placeholder="Search by name..."
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-medium text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* 🟢 NEW: Category Filter Dropdown */}
          <div className="relative flex-1 w-full">
            <FiLayers className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 z-10" />
            <select 
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-sm appearance-none cursor-pointer"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="ALL">All Categories</option>
              <option value="Material Supplier">Material Suppliers</option>
              <option value="Job Worker">Job Workers</option>
              <option value="Full Service Factory">Full Service Factories</option>
              <option value="Trading">Trading Partners</option>
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              ▼
            </div>
          </div>

          <div className="flex items-center gap-2 text-slate-400 px-4 border-l border-slate-200 h-10">
            <FiFilter />
            <span className="text-xs font-bold uppercase tracking-widest">{filteredVendors.length} Result{filteredVendors.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        {/* VENDOR SHEET (TABLE) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] uppercase tracking-[0.15em] text-slate-500 font-black">
                  <th className="px-6 py-5">Vendor Name</th>
                  <th className="px-6 py-5">Category</th>
                  <th className="px-6 py-5">Contact Details</th>
                  <th className="px-6 py-5">Tax Info (GST)</th>
                  <th className="px-6 py-5">Primary Address</th>
                  <th className="px-6 py-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVendors.map((vendor) => (
                  <tr key={vendor._id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-5">
                      <div className="font-bold text-slate-900 text-sm">{vendor.name}</div>
                    </td>
                    <td className="px-6 py-5">
                      <span className={`text-[9px] uppercase font-black px-2.5 py-1 rounded-md border ${
                        vendor.category === "Material Supplier" ? "bg-blue-50 text-blue-700 border-blue-100" :
                        vendor.category === "Job Worker" ? "bg-amber-50 text-amber-700 border-amber-100" :
                        "bg-purple-50 text-purple-700 border-purple-100"
                      }`}>
                        {vendor.category}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="space-y-1 text-xs font-bold text-slate-600">
                        {vendor.phone && <div className="flex items-center gap-1.5"><FiPhone className="text-slate-400" size={12}/> {vendor.phone}</div>}
                        {vendor.email && <div className="flex items-center gap-1.5"><FiMail className="text-slate-400" size={12}/> {vendor.email}</div>}
                      </div>
                    </td>
                    <td className="px-6 py-5 font-mono text-xs font-bold text-slate-400">
                      {vendor.gst || "N/A"}
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-start gap-2 max-w-xs">
                        <FiMapPin className="text-slate-300 mt-0.5 shrink-0" />
                        <span className="text-xs text-slate-500 font-medium line-clamp-2 italic">{vendor.address || "No address provided"}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <button
                        onClick={() => deleteVendor(vendor._id)}
                        className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <FiTrash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredVendors.length === 0 && !loading && (
            <div className="p-20 text-center flex flex-col items-center justify-center">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <FiUser className="text-slate-400" size={32} />
              </div>
              <h4 className="text-slate-900 font-bold">No Vendors Found</h4>
              <p className="text-slate-500 text-sm mt-1">Try a different search or change the category filter.</p>
            </div>
          )}
        </div>

        {/* ADD VENDOR MODAL */}
        {showVendorModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
              <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h3 className="font-black text-xl text-slate-900 uppercase tracking-tight">Add New Vendor</h3>
                <button onClick={() => setShowVendorModal(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors"><FiX size={24}/></button>
              </div>
              <form onSubmit={handleAddVendor} className="p-8 space-y-5">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.15em] mb-1.5 block">Vendor Full Name</label>
                  <input
                    className="w-full border border-slate-200 p-3.5 rounded-2xl font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50/50"
                    value={newVendor.name}
                    onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })}
                    required
                    placeholder="e.g. Reliance Fabrics Ltd."
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.15em] mb-1.5 block">Category Type</label>
                  <select
                    className="w-full border border-slate-200 p-3.5 rounded-2xl font-bold text-slate-900 bg-slate-50/50 outline-none"
                    value={newVendor.category}
                    onChange={(e) => setNewVendor({ ...newVendor, category: e.target.value })}
                  >
                    <option value="Material Supplier">Material Supplier</option>
                    <option value="Job Worker">Job Worker</option>
                    <option value="Full Service Factory">Full Service Factory</option>
                    <option value="Trading">Trading Partner</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <input
                    className="w-full border border-slate-200 p-3.5 rounded-2xl font-bold text-sm bg-slate-50/50"
                    value={newVendor.phone}
                    onChange={(e) => setNewVendor({ ...newVendor, phone: e.target.value })}
                    placeholder="Phone Number"
                  />
                  <input
                    type="email"
                    className="w-full border border-slate-200 p-3.5 rounded-2xl font-bold text-sm bg-slate-50/50"
                    value={newVendor.email}
                    onChange={(e) => setNewVendor({ ...newVendor, email: e.target.value })}
                    placeholder="Email Address"
                  />
                </div>

                <textarea
                  rows="2"
                  className="w-full border border-slate-200 p-3.5 rounded-2xl font-bold text-sm bg-slate-50/50 outline-none resize-none"
                  value={newVendor.address}
                  onChange={(e) => setNewVendor({ ...newVendor, address: e.target.value })}
                  placeholder="Full Office/Factory Address..."
                />

                <input
                  className="w-full border border-slate-200 p-3.5 rounded-2xl font-bold text-sm bg-slate-50/50"
                  value={newVendor.gst}
                  onChange={(e) => setNewVendor({ ...newVendor, gst: e.target.value })}
                  placeholder="GSTIN (Optional)"
                />

                <div className="flex gap-3 pt-4">
                  <button type="button" onClick={() => setShowVendorModal(false)} className="flex-1 bg-slate-100 text-slate-500 font-black py-4 rounded-2xl hover:bg-slate-200 transition-all text-xs uppercase tracking-widest">Cancel</button>
                  <button
                    disabled={isSubmittingVendor}
                    className={`flex-1 font-black py-4 rounded-2xl flex items-center justify-center gap-2 text-xs uppercase tracking-widest transition-all ${
                      isSubmittingVendor ? "bg-slate-400" : "bg-blue-600 hover:bg-blue-700 text-white shadow-xl shadow-blue-100"
                    }`}
                  >
                    {isSubmittingVendor ? <FiRefreshCw className="animate-spin" /> : "Save Vendor"}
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