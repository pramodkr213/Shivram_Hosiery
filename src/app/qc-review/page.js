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

  const handleSubmitDecision = async () => {
    if (!selectedJob || !decision) return;

    try {
      const isPO = !!selectedJob.orderId;
      const endpoint = isPO ? "/procurement/review-decision" : "/quality/review";
      const payload = isPO
        ? { orderId: selectedJob.orderId, itemId: selectedJob.itemId, decision, adminNotes: adminNote }
        : { jobId: selectedJob.jobId, decision, adminNotes: adminNote };

      const res = await api.post(endpoint, payload);
      setModalOpen(false);
      setSelectedJob(null);
      fetchHeldJobs();
      alert(res.data.msg);
    } catch (error) {
      alert("Error: " + (error.response?.data?.msg || error.message));
    }
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto animate-in fade-in h-screen flex flex-col">
      <div className="mb-6 flex-shrink-0">
        <h1 className="text-3xl font-black text-slate-900 flex items-center gap-2">
          <FiAlertTriangle className="text-red-600" /> Admin QC Review
        </h1>
        <p className="text-slate-600 text-md mt-1 uppercase font-black text-md">Production & Procurement Overrides</p>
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
        </div>
      ) : (
        <div className="flex-1 overflow-auto border border-slate-200 rounded-xl shadow-sm bg-white">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 sticky top-0 z-10 text-lg font-black text-slate-700 uppercase tracking-widest border-b">
              <tr>
                <th className="p-4">Reference</th>
                <th className="p-4">Product Name</th>
                <th className="p-4 text-center bg-red-50 text-red-600">Rejections Detail (Sample)</th>
                <th className="p-4 text-center bg-emerald-50 text-emerald-600">Sample Results</th>
                <th className="p-4">Inspector Feedback</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {heldJobs.map((job) => {
                const isPO = !!job.orderId;
                const rejected = Number(job.rejectedQty || 0);
                const sample = Number(job.sampleSize || 1);
                const passed = Math.max(0, sample - rejected);

                return (
                  <tr key={isPO ? `${job.orderId}-${job.itemId}` : job._id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-50">
                    <td className="p-4">
                      <div className="font-mono text-md font-black text-slate-700">{isPO ? `PO-${job.poNumber}` : (job.jobId || "N/A")}</div>
                      <div className="text-md text-slate-600 font-bold mt-0.5">{new Date(job.date || job.createdAt).toLocaleDateString()}</div>
                      <span className={`text-md px-1.5 py-0.5 rounded font-black uppercase mt-1 inline-block ${isPO ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                        {isPO ? "Vendor Delivery" : "In-House production"}
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="font-bold text-slate-800 text-lg">{job.itemName || job.productName}</div>
                      <div className="text-md font-black text-slate-600 uppercase tracking-tighter">{job.itemType}</div>
                    </td>

                    {/* 🟢 FIXED: This column now shows EXACTLY what the feedback column shows */}
                    <td className="p-4 text-center bg-red-50/20 border-x border-white">
                      <div className="flex flex-col items-center">

                        <div className="font-black text-red-600 text-2xl leading-none">
                          {rejected}
                        </div>
                        {/* 🎯 Directly using job.feedback string to avoid wrong calculations */}
                        <div className="text-md font-black text-red-600 uppercase mt-2 tracking-tight">
                          {job.feedback}
                        </div>
                      </div>
                    </td>

                    <td className="p-4 text-center bg-emerald-50/20 border-r border-white">
                      <div className="font-black text-emerald-600 text-xl leading-none">{passed}</div>
                      <div className="text-md font-bold text-slate-600 uppercase mt-2">Passed (Out of {sample})</div>
                      {isPO && <div className="text-md text-slate-600 font-bold mt-1">Batch Total: {job.receivedQty} Units</div>}
                    </td>

                    <td className="p-4 max-w-[250px]">
                      <div className="text-lg font-black text-slate-600 uppercase mb-1 flex items-center gap-1"><FiUser size={16} /> {job.inspector}</div>
                      <p className="text-md italic text-slate-600 font-bold leading-relaxed">"{job.feedback}"</p>
                    </td>

                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openReviewModal(job, 'approve')}
                          className="bg-emerald-600 text-white text-md font-black px-4 py-2.5 rounded-xl uppercase shadow-lg transition-all active:scale-95"
                        >
                          Approve
                        </button>

                        {/* 🟢 NEW REWORK BUTTON (Only for In-House Production) */}
                        {!isPO && (
                          <button
                            onClick={() => openReviewModal(job, 'rework')}
                            className="bg-amber-500 text-white text-md font-black px-4 py-2.5 rounded-xl uppercase shadow-lg transition-all active:scale-95"
                          >
                            Rework
                          </button>
                        )}

                        <button
                          onClick={() => openReviewModal(job, 'reject')}
                          className="bg-red-600 text-white text-md font-black px-4 py-2.5 rounded-xl uppercase shadow-lg transition-all active:scale-95"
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

      {/* Modal remains the same */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 border border-slate-100">
            <h3 className={`text-xl font-black uppercase mb-2 ${decision === 'approve' ? 'text-emerald-600' :
              decision === 'rework' ? 'text-amber-500' : 'text-red-600'
              }`}>
              Confirm {decision}
            </h3>
            <textarea className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium outline-none h-32 mb-6" placeholder="Reason..." value={adminNote} onChange={(e) => setAdminNote(e.target.value)} />
            <div className="flex gap-3">
              <button onClick={() => setModalOpen(false)} className="flex-1 py-4 text-md font-black uppercase text-slate-500 bg-slate-100 rounded-2xl">Cancel</button>
              <button onClick={handleSubmitDecision} className={`flex-1 py-4 text-white text-md font-black uppercase rounded-2xl shadow-lg ${decision === 'approve' ? 'bg-emerald-600 shadow-emerald-100' : 'bg-red-600 shadow-red-100'}`}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}