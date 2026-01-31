"use client";
import { useState, useEffect } from "react";
import api from "@/utils/api";
import {
  FiCheckCircle,
  FiLayers,
  FiPackage,
  FiBox,
  FiAlertTriangle,
  FiShield,
  FiSearch,
} from "react-icons/fi";

export default function QualityPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("STITCHING"); // 🟢 Tab State
  const [inspectorName, setInspectorName] = useState("Loading...");

  // Modal State
  const [selectedJob, setSelectedJob] = useState(null);
  const [formData, setFormData] = useState({
    sampleSize: "",
    qtyRejected: "",
    notes: "",
  });

  const [stats, setStats] = useState({
    defectRate: "0.00",
    projectedPass: 0,
    isHold: false,
  });

  useEffect(() => {
    fetchPendingJobs();
    const user = JSON.parse(localStorage.getItem("userInfo"));
    if (user) setInspectorName(user.name);
  }, []);

  const fetchPendingJobs = async () => {
    try {
      const res = await api.get("/quality/pending");
      setJobs(res.data);
    } catch (error) {
      console.error("Error fetching jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  // 🟢 TAB FILTER LOGIC
  const filteredJobs = jobs.filter(job => {
    if (activeTab === "STITCHING") return job.currentStep === "Stitching_QC_Pending";
    if (activeTab === "FINAL") return job.currentStep === "QC_Pending";
    return false;
  });

  useEffect(() => {
    if (!selectedJob) return;
    const total = selectedJob.totalQty || 0;
    const sample = Number(formData.sampleSize) || 0;
    const rejected = Number(formData.qtyRejected) || 0;

    let rate = sample > 0 ? (rejected / sample) * 100 : 0;
    let passed = Math.max(0, total - rejected);

    setStats({
      defectRate: rate.toFixed(2),
      projectedPass: passed,
      isHold: rate >= 20,
    });
  }, [formData.sampleSize, formData.qtyRejected, selectedJob]);

  const handleSubmit = async () => {
    const sample = Number(formData.sampleSize);
    if (!sample || sample <= 0) return alert("Please enter a valid Sample Size");

    let confirmMsg = `Confirm ${activeTab === 'STITCHING' ? '1st Gate' : 'Final Gate'} results?`;
    if (stats.isHold) confirmMsg += `\n\n⚠️ REJECTION RATE IS HIGH (${stats.defectRate}%). Sent to Admin.`;

    if (!confirm(confirmMsg)) return;

    try {
      const res = await api.post("/quality/submit", {
        jobId: selectedJob.jobId,
        sampleSize: sample,
        qtyRejected: formData.qtyRejected,
        notes: formData.notes,
      });

      alert(res.data.msg);
      setSelectedJob(null);
      setFormData({ sampleSize: "", qtyRejected: "", notes: "" });
      fetchPendingJobs();
    } catch (error) {
      alert("Error: " + (error.response?.data?.msg || error.message));
    }
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto min-h-screen bg-white">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Quality Control Hub</h1>
          <p className="text-slate-800 text-md mt-1 font-bold">Verify production quality at critical gates.</p>
        </div>
        <div className="bg-slate-50 px-4 py-2 rounded-lg border border-slate-200 text-md font-bold text-slate-800">
          Inspector: {inspectorName}
        </div>
      </div>

      {/* 🟢 THE GATE SWITCHER (TABS) */}
      <div className="flex gap-4 mb-8 border-b border-slate-100 pb-4">
        <button
          onClick={() => setActiveTab("STITCHING")}
          className={`flex items-center gap-3 px-6 py-4 rounded-2xl border-2 transition-all ${activeTab === "STITCHING"
            ? "bg-indigo-600 border-indigo-600 text-white shadow-lg"
            : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
            }`}
        >
          <FiLayers size={20} />
          <div className="text-left">
            <div className="text-md font-black uppercase opacity-70">Gate 1</div>
            <div className="font-black text-md uppercase">Stitching QC</div>
          </div>
        </button>

        <button
          onClick={() => setActiveTab("FINAL")}
          className={`flex items-center gap-3 px-6 py-4 rounded-2xl border-2 transition-all ${activeTab === "FINAL"
            ? "bg-emerald-600 border-emerald-600 text-white shadow-lg"
            : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
            }`}
        >
          <FiCheckCircle size={20} />
          <div className="text-left">
            <div className="text-md font-black uppercase opacity-70">Gate 2</div>
            <div className="font-black text-md uppercase">Final Packing QC</div>
          </div>
        </button>
      </div>

      {/* Table Section */}
      <div className="border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-md">
          <thead className="bg-slate-50 text-slate-800 font-black uppercase text-lg tracking-widest border-b">
            <tr>
              <th className="p-5">Job Reference</th>
              <th className="p-5">Product Details</th>
              <th className="p-5 text-center">Batch Size</th>
              <th className="p-5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan="4" className="p-12 text-center text-slate-400 font-bold">Loading queue...</td></tr>
            ) : filteredJobs.length === 0 ? (
              <tr><td colSpan="4" className="p-12 text-center text-slate-400 italic">No jobs pending in this gate.</td></tr>
            ) : (
              filteredJobs.map((job) => {
                // 🟢 Capture Lot Number from direct property or productionData
                const activeLot = job.lotNumber || job.productionData?.sfgSource?.lotNumber || 'N/A';

                return (
                  <tr key={job._id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="p-5">
                      <div className="font-mono text-blue-800 font-black text-md">{job.jobId}</div>
                      {/* 🟢 LOT NUMBER DISPLAYED HERE */}
                      <div className="text-sm text-purple-600 font-bold mt-1 uppercase bg-purple-50 w-fit px-2 py-0.5 rounded border border-purple-100">
                        LOT: {activeLot}
                      </div>
                    </td>
                    <td className="p-5">
                      <div className="font-bold text-slate-800">{job.productId?.name}</div>
                      <div className="text-md text-slate-800 font-mono">{job.productId?.sku}</div>
                    </td>
                    <td className="p-5 text-center font-black text-lg text-slate-700">{job.totalQty}</td>
                    <td className="p-5 text-right">
                      <button
                        onClick={() => setSelectedJob(job)}
                        className={`px-6 py-2.5 rounded-xl text-sm font-black uppercase transition-all shadow-md active:scale-95 ${activeTab === "STITCHING" ? "bg-indigo-600 hover:bg-indigo-700 text-white" : "bg-emerald-600 hover:bg-emerald-700 text-white"
                          }`}
                      >
                        Start Inspection
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {selectedJob && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="p-8">
              <h2 className="text-xl font-black uppercase text-slate-900 mb-1">
                {activeTab === 'STITCHING' ? 'Stitching Gate Check' : 'Final Packing Gate'}
              </h2>
              <div className="flex items-center gap-2 mb-8">
                <p className="text-md font-bold text-slate-800 uppercase tracking-tight">{selectedJob.jobId}</p>
                <span className="text-md font-black text-purple-600 uppercase bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                  LOT: {selectedJob.lotNumber || selectedJob.productionData?.sfgSource?.lotNumber || 'N/A'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <label className="text-md font-black text-slate-400 uppercase">Sample Size</label>
                  <input type="number" className="w-full bg-transparent text-2xl font-black outline-none" value={formData.sampleSize} onChange={e => setFormData({ ...formData, sampleSize: e.target.value })} />
                </div>
                <div className="bg-red-50 p-4 rounded-2xl border border-red-100">
                  <label className="text-md font-black text-red-400 uppercase">Rejected Pieces</label>
                  <input type="number" className="w-full bg-transparent text-2xl font-black text-red-600 outline-none" value={formData.qtyRejected} onChange={e => setFormData({ ...formData, qtyRejected: e.target.value })} />
                </div>
              </div>

              <div className={`p-4 rounded-2xl mb-6 border-2 ${stats.isHold ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
                <div className="flex justify-between items-center">
                  <span className="text-md font-black uppercase">Defect Rate: {stats.defectRate}%</span>
                  <span className="text-md font-black uppercase">Status: {stats.isHold ? '🚨 HOLD' : '✅ PASS'}</span>
                </div>
              </div>

              <textarea className="w-full p-4 bg-slate-50 border rounded-2xl h-24 text-sm mb-6" placeholder="Observations..." value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} />

              <div className="flex gap-3">
                <button onClick={() => setSelectedJob(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black uppercase text-md rounded-2xl">Cancel</button>
                <button onClick={handleSubmit} className={`flex-1 py-4 text-white font-black uppercase text-md rounded-2xl shadow-lg ${stats.isHold ? 'bg-red-600' : (activeTab === 'STITCHING' ? 'bg-indigo-600' : 'bg-emerald-600')}`}>
                  Submit Results
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}