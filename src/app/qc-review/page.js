"use client";
import { useState, useEffect } from "react";
import api from "@/utils/api";
import { 
  FiAlertTriangle, FiCheck, FiX, FiUser, FiLayers, FiPackage 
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
    setLoading(true);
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

  // 🟢 FIXED: handleSubmitDecision integrated with PO logic
  const handleSubmitDecision = async () => {
    if (!selectedJob || !decision) return;

    try {
      // 🎯 Logic: Identify if it's a PO based on the flattened structure from backend
      const isPO = !!selectedJob.orderId;
      
      // Use specific endpoint for POs to handle array indexing correctly
      const endpoint = isPO ? "/procurement/review-decision" : "/quality/review";
      
      // 🎯 Payload: Sends orderId/itemId for POs, or jobId for JobCards
      const payload = isPO 
        ? { 
            orderId: selectedJob.orderId, 
            itemId: selectedJob.itemId, 
            decision, 
            adminNotes: adminNote 
          }
        : { 
            jobId: selectedJob.jobId, 
            decision, 
            adminNotes: adminNote 
          };

      const res = await api.post(endpoint, payload);
      
      setModalOpen(false);
      setSelectedJob(null);
      
      // Refresh list after decision
      fetchHeldJobs();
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
            <div className="flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin"></div>
                Syncing QC Data...
            </div>
        </div>
      ) : heldJobs.length === 0 ? (
        <div className="p-16 bg-slate-50 border border-dashed rounded-3xl text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-white shadow-sm text-emerald-500 rounded-full flex items-center justify-center mb-4">
                <FiCheck size={32} />
            </div>
            <h3 className="text-slate-900 font-bold text-xl uppercase">All Clear</h3>
            <p className="text-slate-500 mt-1">No production batches or vendor shipments are currently on hold.</p>
        </div>
      ) : (
        <div className="flex-1 overflow-auto border border-slate-200 rounded-xl shadow-sm bg-white">
          <table className="w-full text-left">
            <thead className="bg-slate-50 sticky top-0 z-10 text-[10px] font-black text-slate-500 uppercase tracking-widest border-b">
                <tr>
                    <th className="p-4">Batch / Job Info</th>
                    <th className="p-4">Product</th>
                    <th className="p-4 text-center bg-red-50 text-red-600">Rejections</th>
                    <th className="p-4 text-center bg-emerald-50 text-emerald-600">Passed</th>
                    <th className="p-4">Inspector Feedback</th>
                    <th className="p-4 text-right">Actions</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
            {heldJobs.map((job) => {
              const isPO = !!job.orderId;
              const inspector = job.inspector || job.qcResult?.inspector || "Unknown";
              const notes = job.feedback || job.qcResult?.notes || "Pending Review";
              const rejected = Number(job.rejectedQty !== undefined ? job.rejectedQty : job.qcResult?.rejectedQty) || 0;
              const sample = Number(job.sampleSize !== undefined ? job.sampleSize : job.qcResult?.sampleSize) || 1;
              
              const passed = isPO 
                ? (Number(job.receivedQty || 0) - rejected) 
                : (Number(job.qcResult?.passedQty) || 0);
              
              const rejectionRate = ((rejected / (sample || 1)) * 100).toFixed(1);

              return (
                <tr key={isPO ? `${job.orderId}-${job.itemId}` : job._id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-50">
                  <td className="p-4">
                    <div className="font-mono text-xs font-black text-slate-700">
                      {isPO ? `PO-${job.poNumber}` : (job.jobId || "N/A")}
                    </div>
                    <div className="text-[10px] text-slate-400 font-bold mt-0.5">
                      {new Date(job.date || job.createdAt).toLocaleDateString()}
                    </div>
                    <span className={`text-[8px] px-1.5 py-0.5 rounded font-black uppercase mt-1 inline-block ${isPO ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                      {isPO ? "Vendor Shipment" : "In-House Production"}
                    </span>
                  </td>

                  <td className="p-4">
                    <div className="font-bold text-slate-800 text-sm">
                      {job.itemName || job.productName || job.productId?.name || "Unknown Product"}
                    </div>
                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">
                      {isPO ? `TYPE: ${job.itemType || 'N/A'}` : `SKU: ${job.productId?.sku || 'N/A'}`}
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
                      {isPO ? `Total Batch: ${job.receivedQty}` : `Sample: ${sample}`}
                    </div>
                  </td>

                  <td className="p-4 max-w-[250px]">
                    <div className="text-[9px] font-black text-slate-400 uppercase mb-1 flex items-center gap-1">
                      <FiUser size={10} /> {inspector}
                    </div>
                    <p className="text-xs italic text-slate-600 line-clamp-2 leading-relaxed">
                      "{notes}"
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

      {/* DECISION MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 border border-slate-100">
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h3 className={`text-xl font-black uppercase ${decision === 'approve' ? 'text-emerald-600' : 'text-red-600'}`}>
                    Confirm {decision}
                    </h3>
                    <p className="text-xs text-slate-400 font-bold uppercase mt-1">Reviewing {selectedJob.itemName || selectedJob.productName}</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="text-slate-300 hover:text-slate-600 transition-colors">
                    <FiX size={24} />
                </button>
            </div>

            <textarea 
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium outline-none h-32 mb-6 focus:ring-2 focus:ring-slate-100 transition-all" 
                placeholder="Provide a reason for this override/decision..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
            />
            
            <div className="flex gap-3">
              <button 
                onClick={() => setModalOpen(false)} 
                className="flex-1 py-4 text-[10px] font-black uppercase text-slate-500 bg-slate-100 rounded-2xl hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleSubmitDecision} 
                className={`flex-1 py-4 text-white text-[10px] font-black uppercase rounded-2xl shadow-lg transition-all active:scale-95 ${decision === 'approve' ? 'bg-emerald-600 shadow-emerald-100' : 'bg-red-600 shadow-red-100'}`}
              >
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}