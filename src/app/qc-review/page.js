"use client";
import { useState, useEffect } from "react";
import api from "@/utils/api";
import { 
  FiAlertTriangle, FiCheck, FiX, FiUser, FiLayers 
} from "react-icons/fi";

export default function AdminQCReview() {
  const [heldJobs, setHeldJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [decision, setDecision] = useState(null); 
  const [adminNote, setAdminNote] = useState("");

  useEffect(() => { fetchHeldJobs(); }, []);

  const fetchHeldJobs = async () => {
    setLoading(true); // 🟢 Show syncing state
    try {
      const res = await api.get("/quality/held");
      setHeldJobs(res.data);
    } catch (error) {
      console.error("Error fetching held jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  const openReviewModal = (job, type) => {
    setSelectedJob(job);
    setDecision(type);
    setAdminNote(""); 
    setModalOpen(true);
  };

  const handleSubmitDecision = async () => {
    if (!selectedJob || !decision) return;

    try {
      // 🟢 Logic: Check if ID starts with PO- or has item_id property
      const isPO = selectedJob.jobId?.startsWith('PO-') || selectedJob.item_id;
      
      // Use the specific endpoint we added to purchaseController for POs
      const endpoint = isPO ? "/procurement/review-decision" : "/quality/review";
      
      const payload = isPO 
        ? { orderId: selectedJob._id, decision, adminNotes: adminNote }
        : { jobId: selectedJob.jobId, decision, adminNotes: adminNote };

      const res = await api.post(endpoint, payload);
      
      setModalOpen(false);
      setSelectedJob(null);
      
      // Refresh with a slight delay for database indexing
      setTimeout(() => {
        fetchHeldJobs();
      }, 500);

      alert(res.data.msg); 
    } catch (error) {
      console.error("QC Review Decision Error:", error);
      alert("Error: " + (error.response?.data?.msg || error.message));
    }
};

  return (
    <div className="p-6 max-w-[1600px] mx-auto animate-in fade-in h-screen flex flex-col">
      <div className="mb-6 flex-shrink-0">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <FiAlertTriangle className="text-red-600" /> Admin QC Review
        </h1>
        <p className="text-slate-500 text-sm mt-1 uppercase font-black text-[10px]">Manage Production holds and overrides</p>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-slate-400 font-black uppercase text-xs tracking-widest">
            Syncing QC Data...
        </div>
      ) : heldJobs.length === 0 ? (
        <div className="p-16 bg-slate-50 border border-dashed rounded-3xl text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-white shadow-sm text-emerald-500 rounded-full flex items-center justify-center mb-4">
                <FiCheck size={32} />
            </div>
            <h3 className="text-slate-900 font-bold text-xl uppercase">All Clear</h3>
            <p className="text-slate-500 mt-1">No production batches are currently on hold.</p>
        </div>
      ) : (
        <div className="flex-1 overflow-auto border border-slate-200 rounded-xl shadow-sm bg-white">
          <table className="w-full text-left">
            <thead className="bg-slate-50 sticky top-0 z-10 text-[10px] font-black text-slate-500 uppercase tracking-widest border-b">
                <tr>
                    <th className="p-4">Job Info</th>
                    <th className="p-4">Product</th>
                    <th className="p-4 text-center bg-red-50 text-red-600">Rejections</th>
                    <th className="p-4 text-center bg-emerald-50 text-emerald-600">Passed</th>
                    <th className="p-4">Inspector Feedback</th>
                    <th className="p-4 text-right">Actions</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
            {heldJobs.map((job) => {
  // 🟢 LOGIC: Determine if this is a Purchase Order or Production Job
  const isPO = job.isPO || job.jobId?.startsWith('PO-') || !!job.item_id;
  
  // For POs, the data is in the latest history entry; for Jobs, it's in qcResult
  const lastLog = isPO ? job.history?.[job.history.length - 1] : job.qcResult;
  
  // Mapping logic to ensure correct display of fields
  const inspector = isPO ? lastLog?.receivedBy : lastLog?.inspector;
  const notes = isPO ? (lastLog?.status || "Pending Material Review") : lastLog?.notes;
  const rejected = isPO ? (Number(lastLog?.rejected) || 0) : (Number(lastLog?.rejectedQty) || 0);
  
  // 🎯 FIX: 'sample' is the total shipment qty for POs, ensuring rate is not 300%
  const sample = isPO ? (Number(lastLog?.qty) || 1) : (Number(lastLog?.sampleSize) || 1);
  const passed = isPO ? (Number(lastLog?.qty || 0) - Number(lastLog?.rejected || 0)) : (lastLog?.passedQty || 0);
  
  const rejectionRate = ((rejected / sample) * 100).toFixed(1);

  return (
    <tr key={job._id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-50">
      <td className="p-4">
        <div className="font-mono text-xs font-black text-slate-700">{job.jobId}</div>
        <div className="text-[10px] text-slate-400 font-bold mt-0.5">
          {new Date(job.updatedAt || job.createdAt).toLocaleDateString()}
        </div>
        <span className="text-[8px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 font-black uppercase mt-1 inline-block">
          {isPO ? "Vendor Shipment" : "In-House Production"}
        </span>
      </td>

      {/* 🟢 UPDATED PRODUCT CELL: Safely handles both data types */}
      <td className="p-4">
        <div className="font-bold text-slate-800 text-sm">
          {job.productName || job.productId?.name || job.itemName || "Unknown Product"}
        </div>
        <div className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">
          {isPO ? `TYPE: ${job.itemType}` : `SKU: ${job.productId?.sku || 'N/A'}`}
        </div>
      </td>

      <td className="p-4 text-center bg-red-50/20">
        <div className="font-black text-red-600 text-lg">{rejected}</div>
        <div className={`text-[10px] font-black px-1.5 py-0.5 rounded-full inline-block mt-1 ${rejectionRate >= 20 ? 'bg-red-600 text-white animate-pulse' : 'bg-orange-100 text-orange-600'}`}>
          {rejectionRate}% FAIL
        </div>
      </td>

      <td className="p-4 text-center bg-emerald-50/20 border-x border-white">
        <div className="font-black text-emerald-600 text-lg">{passed}</div>
        <div className="text-[9px] font-bold text-slate-400 uppercase">
          {isPO ? `Approved to Add / ${sample}` : `Sample: ${sample}`}
        </div>
      </td>

      <td className="p-4 max-w-[250px]">
        <div className="text-[9px] font-black text-slate-400 uppercase mb-1 flex items-center gap-1">
          <FiUser size={10} /> {inspector || 'Unknown Inspector'}
        </div>
        <p className="text-xs italic text-slate-600 line-clamp-2 leading-relaxed">
          "{notes || 'No remarks provided.'}"
        </p>
      </td>

      <td className="p-4 text-right">
        <div className="flex justify-end gap-2">
          <button 
            onClick={() => openReviewModal(job, 'approve')} 
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black px-4 py-2.5 rounded-xl uppercase shadow-lg shadow-emerald-100 transition-all active:scale-95"
          >
            Approve
          </button>
          <button 
            onClick={() => openReviewModal(job, 'reject')} 
            className="bg-red-600 hover:bg-red-700 text-white text-[9px] font-black px-4 py-2.5 rounded-xl uppercase shadow-lg shadow-red-100 transition-all active:scale-95"
          >
            Scrap
          </button>
        </div>
      </td>
    </tr>
  );
})}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL PRESERVED */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-8">
            <h3 className={`text-lg font-black uppercase mb-4 ${decision === 'approve' ? 'text-emerald-600' : 'text-red-600'}`}>
              Confirm {decision}
            </h3>
            <textarea 
                className="w-full p-4 bg-slate-50 border rounded-xl text-sm font-medium outline-none h-24 mb-6" 
                placeholder="Reason for decision..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
            />
            <div className="flex gap-3">
              <button onClick={() => setModalOpen(false)} className="flex-1 py-3 text-[10px] font-black uppercase text-slate-400">Cancel</button>
              <button onClick={handleSubmitDecision} className={`flex-1 py-3 text-white text-[10px] font-black uppercase rounded-xl ${decision === 'approve' ? 'bg-emerald-600' : 'bg-red-600'}`}>
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}