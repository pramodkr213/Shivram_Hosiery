"use client";
import { useState, useEffect } from "react";
import api from "@/utils/api";
import AuthGuard from "@/components/AuthGuard";
import {
  FiScissors,
  FiLayers,
  FiPackage,
  FiCheckCircle,
  FiArrowRight,
  FiClock,
  FiSearch,
  FiX,
  FiMapPin,
  FiAlertTriangle,
  FiUser,
  FiChevronsRight,
  FiList,
  FiCheckSquare,
  FiShield,
  FiActivity,
  FiBox,
} from "react-icons/fi";

// 🟢 UPDATED: Removed Assembly QC to streamline to 4 steps
// 🟢 SECTION 1: Updated 4-Step Workflow
const WORKFLOW_STEPS = [
  {
    id: "Cutting_Started",
    label: "Cutting",
    icon: FiScissors,
    color: "amber",
    routeKey: "cutting",
  },
  {
    id: "Sewing_Started",
    label: "Stitching",
    icon: FiLayers,
    color: "indigo",
    routeKey: "stitching",
  },
  {
    id: "Packaging_Started",
    label: "Packing",
    icon: FiPackage,
    color: "purple",
    routeKey: "packaging",
  },
  {
    id: "QC_Pending",
    label: "Final QC",
    icon: FiCheckCircle,
    color: "emerald",
    routeKey: null,
  },
];

export default function ShopFloorPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStage, setFilterStage] = useState("ALL");

  const [pickingFeedback, setPickingFeedback] = useState({});
  const [selectedJob, setSelectedJob] = useState(null);

  const [receiveModal, setReceiveModal] = useState({
    isOpen: false,
    jobId: "",
    expectedQty: 0,
    receivedQty: 0,
    stage: "",
  });

  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: null,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const res = await api.get("/shopfloor");
      setJobs(res.data);
      setLoading(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleHandshakeSubmit = async () => {
    try {
      const res = await api.post("/procurement/receive-handshake", {
        jobId: receiveModal.jobId,
        receivedQty: receiveModal.receivedQty,
        stage: receiveModal.stage,
      });
      if (res.data.success) {
        alert("✅ Goods Received Successfully!");
        setReceiveModal({ ...receiveModal, isOpen: false });
        fetchData();
      }
    } catch (error) {
      alert("Error: " + (error.response?.data?.msg || error.message));
    }
  };

  const triggerAction = (job, action) => {
    if (action.actionType === "HANDSHAKE") {
      setReceiveModal({
        isOpen: true,
        jobId: job.jobId,
        expectedQty: action.expectedQty,
        receivedQty: action.expectedQty,
        stage: job.currentStep,
      });
    } else {
      triggerAdvanceStage(job.jobId, action.nextStage, action.label);
    }
  };

  const triggerAdvanceStage = (jobId, nextStage, label) => {
    setConfirmDialog({
      isOpen: true,
      title: `Complete ${label}`,
      message: `Confirm that ${label} is finished. Move Job ${jobId} to the next stage?`,
      onConfirm: async () => {
        try {
          const res = await api.post("/shopfloor/receive", {
            jobId,
            nextStage,
          });

          if (res.data.success) {
            fetchData();
          }
        } catch (e) {
          console.error("Stage Update Error:", e);
          alert(
            "Error updating stage: " + (e.response?.data?.msg || e.message)
          );
        }
        setConfirmDialog({ isOpen: false });
      },
    });
  };

  // 🟢 GLITCH FIX: Updated status logic for the 4-step pipeline
  // 🟢 SECTION 2: Fixed Status Logic for 4 Steps
  const getStepStatus = (job, stepId) => {
    const currentStepId = job.currentStep;

    // Numerical weight to map DB states to the 4 UI steps
    const stepWeights = {
      Cutting_Pending: 0,
      Cutting_Started: 1,
      Cutting_Completed: 2,
      Stitching_Pending: 2,
      Sewing_Started: 3,
      Stitching_Completed: 4,
      Packaging_Pending: 4,
      Packaging_Started: 5,
      QC_Pending: 6,
    };

    const currentWeight = stepWeights[currentStepId] || 0;

    if (stepId === "Cutting_Started") {
      if (currentWeight > 1) return "completed";
      if (currentWeight === 1 || currentStepId === "Cutting_Pending")
        return "active";
    }
    if (stepId === "Sewing_Started") {
      if (currentWeight > 3) return "completed";
      if (currentWeight === 2 || currentWeight === 3) return "active";
    }
    if (stepId === "Packaging_Started") {
      if (currentWeight > 5) return "completed";
      if (currentWeight === 4 || currentWeight === 5) return "active";
    }
    if (stepId === "QC_Pending") {
      if (currentWeight === 6) return "active";
    }

    return "pending";
  };

  const getNextStepLabel = (currentStepId) => {
    if (currentStepId === "Cutting_Pending") return "Start Cutting";
    if (currentStepId === "Stitching_Pending") return "Start Stitching";
    if (currentStepId === "Packaging_Pending") return "Start Packing";
    const currentIndex = WORKFLOW_STEPS.findIndex(
      (s) => s.id === currentStepId
    );
    if (currentIndex === -1 || currentIndex === WORKFLOW_STEPS.length - 1)
      return "Finish";
    return WORKFLOW_STEPS[currentIndex + 1].label;
  };


  const getActionConfig = (job) => {
    const { currentStep, logisticsStatus, routing } = job;
  
    // 1. HANDSHAKE: If goods are arriving from ANY vendor stage
    if (logisticsStatus === "In_Transit") {
      return { 
        text: "Receive from Vendor", 
        actionType: "HANDSHAKE", 
        nextStage: currentStep, 
        color: "bg-emerald-600", 
        label: "Goods Receipt", 
        expectedQty: job.totalQty 
      };
    }
  
    switch (currentStep) {
      case "Cutting_Pending":
        return { text: "Start Cutting", nextStage: "Cutting_Started", color: "bg-blue-600", label: "Cutting" };
      
      case "Cutting_Started":
        return { text: "Cutting Done", nextStage: "Sewing_Started", color: "bg-amber-600", label: "Stitching" };
  
      case "Sewing_Started":
        return { text: "Stitching Done", nextStage: "Stitching_Completed", color: "bg-indigo-600", label: "Stitching" };

      // 🟢 BRIDGE LOGIC: If Stitching is done but Packaging is assigned to a Vendor
      case "Stitching_Completed":
        const packingVendor = routing?.packing?.vendorName;
        if (packingVendor && packingVendor !== "In-House") {
            return { 
                text: `Send to ${packingVendor}`, 
                nextStage: "Packaging_Pending", 
                color: "bg-orange-500", 
                label: "Vendor Handover" 
            };
        }
        // If In-House, go straight to Start Packaging
        return { text: "Start Packaging", nextStage: "Packaging_Started", color: "bg-blue-600", label: "Packing" };
  
      case "Packaging_Pending":
        return { text: "Start Packaging", nextStage: "Packaging_Started", color: "bg-blue-600", label: "Packing" };
  
      case "Packaging_Started":
        return { text: "Packing Done", nextStage: "Packaging_Completed", color: "bg-purple-600", label: "Final QC" };
  
      default:
        return null;
    }
  };

  // 🟢 SECTION 4: Improved Filter Logic
  const filteredJobs = jobs.filter((job) => {
    if (
      job.type === "Full-Buy" ||
      job.status === "Completed" ||
      job.currentStep === "QC_Completed"
    )
      return false;

    const matchesSearch = job.jobId
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    if (filterStage === "ALL") return matchesSearch;

    // Grouping sub-stages into the 4 main categories for the filters
    if (filterStage === "Cutting_Started")
      return (
        matchesSearch &&
        (job.currentStep === "Cutting_Pending" ||
          job.currentStep === "Cutting_Started")
      );

    if (filterStage === "Sewing_Started")
      return (
        matchesSearch &&
        (job.currentStep === "Stitching_Pending" ||
          job.currentStep === "Sewing_Started" ||
          job.currentStep === "Stitching_Completed")
      );

    if (filterStage === "Packaging_Started")
      return (
        matchesSearch &&
        (job.currentStep === "Packaging_Pending" ||
          job.currentStep === "Packaging_Started" ||
          job.currentStep === "Packaging_Completed")
      );

    return matchesSearch && job.currentStep === filterStage;
  });

  return (
    <AuthGuard requiredPermission="shop-floor">
      <div className="p-6 max-w-[1600px] mx-auto min-h-screen bg-white">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
              Production Floor
            </h1>
            <p className="text-slate-500 text-sm font-medium">
              Managing Active Production Pipeline.
            </p>
          </div>
          <div className="relative">
            <FiSearch className="absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search Job ID..."
              className="pl-10 pr-4 py-2 bg-slate-50 border rounded-xl text-sm font-bold outline-none w-64"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Filter Cards */}
        <div className="flex gap-3 overflow-x-auto pb-6 scrollbar-hide">
          <button
            onClick={() => setFilterStage("ALL")}
            className={`flex-shrink-0 px-5 py-3 rounded-2xl border-2 transition-all flex items-center gap-3 ${
              filterStage === "ALL"
                ? "bg-slate-900 border-slate-900 text-white shadow-lg"
                : "bg-white border-slate-100 text-slate-500 hover:border-slate-300"
            }`}
          >
            <span className="font-black text-lg">
              {
                jobs.filter(
                  (j) =>
                    j.type !== "Full-Buy" &&
                    j.status !== "Completed" &&
                    j.currentStep !== "QC_Completed"
                ).length
              }
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest">
              Active
            </span>
          </button>
          {WORKFLOW_STEPS.map((step) => {
            const count = jobs.filter((j) => {
              if (j.type === "Full-Buy" || j.status === "Completed")
                return false;
              // 🟢 GLITCH FIX: Ensure counts reflect pending sub-stages
              if (step.id === "Cutting_Started")
                return (
                  j.currentStep === "Cutting_Pending" ||
                  j.currentStep === "Cutting_Started"
                );
              if (step.id === "Sewing_Started")
                return (
                  j.currentStep === "Stitching_Pending" ||
                  j.currentStep === "Sewing_Started"
                );
              if (step.id === "Packaging_Started")
                return (
                  j.currentStep === "Packaging_Pending" ||
                  j.currentStep === "Packaging_Started"
                );
              return j.currentStep === step.id;
            }).length;
            return (
              <button
                key={step.id}
                onClick={() => setFilterStage(step.id)}
                className={`flex-shrink-0 px-5 py-3 rounded-2xl border-2 transition-all flex items-center gap-3 ${
                  filterStage === step.id
                    ? "bg-blue-600 border-blue-600 text-white shadow-lg"
                    : "bg-white border-slate-100 text-slate-500 hover:border-slate-200"
                }`}
              >
                <step.icon size={16} />
                <div className="text-left">
                  <div className="font-black text-sm leading-none">{count}</div>
                  <div className="text-[9px] font-bold uppercase mt-1">
                    {step.label}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[1000px]">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="p-4 w-56">Job & Product Info</th>
                <th className="p-4 text-center">Process Pipeline</th>
                <th className="p-4">Location / Lot Details</th>
                <th className="p-4 text-right">Production Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredJobs.map((job) => {
                const action = getActionConfig(job);
                const hasHistory =
                  job.issuedMaterials && job.issuedMaterials.length > 0;
                const nextStepLabel = getNextStepLabel(job.currentStep);

                let currentLocation = "Store";
                let isJobWork = false;
                const stepObj =
                  WORKFLOW_STEPS.find((s) => s.id === job.currentStep) ||
                  WORKFLOW_STEPS[0];
                const route = stepObj?.routeKey
                  ? job.routing?.[stepObj.routeKey]
                  : null;

                if (route) {
                  isJobWork = route.type === "Job Work";
                  currentLocation = isJobWork
                    ? `Vendor: ${route.vendorName}`
                    : "In-House";
                }

                const displayLot =
                  job.lotNumber || job.batchNumber || job.planId?.batchNumber;

                return (
                  <tr
                    key={job._id}
                    className="hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="p-4 align-top">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-mono text-blue-600 font-bold text-[10px] bg-blue-50 px-2 py-0.5 rounded">
                          {job.jobId}
                        </span>
                        {displayLot && (
                          <span className="font-mono text-purple-600 font-bold text-[10px] bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                            LOT: {displayLot}
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-slate-800 text-sm mt-1">
                        {job.productId?.name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {job.productId?.sku || "NO-SKU"}
                      </div>
                      <div className="text-[10px] text-slate-500 font-bold mt-2 uppercase">
                        Qty: {job.totalQty} |{" "}
                        <span className="text-slate-400 font-medium">
                          Client: {job.planId?.clientName || "Internal"}
                        </span>
                      </div>
                      <button
                        onClick={() => setSelectedJob(job)}
                        className="text-[10px] text-blue-500 font-bold flex items-center gap-1 mt-3 hover:underline tracking-tight"
                      >
                        <FiClock /> TIMELINE LOG
                      </button>
                    </td>

                    <td className="p-4 align-middle">
                      <div className="flex items-center justify-center w-full max-w-lg mx-auto relative px-4">
                        <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-100 -z-10"></div>
                        {WORKFLOW_STEPS.map((step) => {
                          const status = getStepStatus(job, step.id);
                          return (
                            <div
                              key={step.id}
                              className="flex-1 flex flex-col items-center"
                            >
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] transition-all ${
                                  status === "completed"
                                    ? "bg-emerald-500 text-white"
                                    : status === "active"
                                    ? "bg-blue-600 text-white shadow-lg scale-110"
                                    : "bg-white border border-slate-200 text-slate-200"
                                }`}
                              >
                                <step.icon size={12} />
                              </div>
                              <span
                                className={`text-[8px] mt-1 font-bold uppercase ${
                                  status === "active"
                                    ? "text-blue-600"
                                    : "text-slate-300"
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </td>

                    <td className="p-4 align-top">
                      <div
                        className={`flex flex-col gap-1 text-xs font-bold ${
                          isJobWork ? "text-amber-600" : "text-slate-600"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <FiMapPin className="mt-0.5" />
                          <span>{currentLocation}</span>
                        </div>
                        {isJobWork && (
                          <div className="text-[9px] bg-amber-50 px-1 py-0.5 rounded border border-amber-100 uppercase tracking-tighter w-fit ml-6">
                            Job Work Active
                          </div>
                        )}
                        {job.currentStep === "Packaging_Pending" && (
                          <div className="mt-2 p-2 bg-blue-50 border border-blue-100 rounded-lg animate-pulse">
                            <p className="text-[9px] font-black text-blue-600 uppercase">
                              Ready for Packaging
                            </p>
                            <p className="text-xs font-black text-slate-800 flex items-center gap-1 mt-0.5">
                              <FiPackage size={12} /> SFG Lot: SFG-
                              {job.jobId.split("-").pop()}
                            </p>
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-slate-400 mt-1 ml-6 text-[10px]">
                          <FiChevronsRight /> Next:{" "}
                          <span className="text-slate-600 font-bold uppercase">
                            {nextStepLabel}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="p-4 text-right align-top w-80">
                      {action ? (
                        <button
                          onClick={() => triggerAction(job, action)}
                          className={`px-4 py-2 text-white text-[11px] font-black rounded-lg shadow-sm active:scale-95 transition-all ${action.color} mb-2 shadow-lg hover:brightness-110 flex items-center gap-2 ml-auto`}
                        >
                          {action.text}
                          {action.actionType === "HANDSHAKE" ? (
                            <FiBox className="inline" size={14} />
                          ) : (
                            <FiArrowRight className="inline" size={14} />
                          )}
                        </button>
                      ) : (
                        <>
                          {job.logisticsStatus === "In_Transit" ? (
                            <div className="bg-blue-50 text-blue-700 px-3 py-2 rounded-lg text-[10px] font-black uppercase inline-flex items-center gap-2 border border-blue-200">
                              <FiActivity className="animate-spin" /> In Transit
                              from Vendor
                            </div>
                          ) : job.status === "QC_Pending" ||
                            job.status === "QC_HOLD" ||
                            job.status === "QC_HOLD" ? (
                            <div className="bg-amber-50 text-amber-700 px-3 py-2 rounded-lg text-[10px] font-black uppercase inline-flex items-center gap-1 border border-amber-200">
                              <FiActivity className="animate-pulse" />{" "}
                              {job.status === "QC_HOLD"
                                ? "QC Review Needed"
                                : "Awaiting QC Check"}
                            </div>
                          ) : (
                            <span className="text-xs italic text-slate-300">
                              In Process
                            </span>
                          )}
                        </>
                      )}

                      {hasHistory && (
                        <div className="text-left mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3 text-[10px] shadow-sm">
                          <div className="font-bold text-slate-600 mb-2 flex items-center gap-1 border-b border-slate-200 pb-1">
                            <FiCheckCircle size={10} /> ISSUED MATERIAL
                            (History)
                          </div>
                          <div className="space-y-1">
                            {job.issuedMaterials.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex justify-between text-slate-500 font-mono text-[9px] bg-white px-2 py-1 rounded border border-slate-100"
                              >
                                <span>{item.materialName}</span>
                                <span>
                                  Lot{" "}
                                  <span className="font-bold text-slate-700">
                                    {item.lotNumber}
                                  </span>
                                  :{" "}
                                  <span className="font-bold text-blue-600">
                                    {item.qtyIssued}
                                  </span>
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* PHYSICAL RECEIPT MODAL */}
        {receiveModal.isOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
            <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
              <div className="bg-emerald-600 p-6 text-white flex items-center gap-3">
                <FiBox size={24} />
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight">
                    Confirm Physical Receipt
                  </h2>
                  <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest mt-1">
                    Job ID: {receiveModal.jobId}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">
                      Expected from Vendor
                    </label>
                    <div className="text-2xl font-black text-slate-700">
                      {receiveModal.expectedQty}{" "}
                      <span className="text-sm">pcs</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-emerald-600 uppercase mb-1">
                      Actually Received
                    </label>
                    <input
                      type="number"
                      autoFocus
                      className="w-full p-3 bg-white border-2 border-emerald-100 rounded-xl font-black text-2xl text-emerald-600 focus:border-emerald-500 outline-none transition-all"
                      value={receiveModal.receivedQty}
                      onChange={(e) =>
                        setReceiveModal({
                          ...receiveModal,
                          receivedQty: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl flex items-start gap-3">
                  <div className="text-amber-500 mt-1">⚠️</div>
                  <p className="text-[11px] text-amber-800 font-bold leading-relaxed">
                    CRITICAL: Once confirmed, this record is logged and the QC
                    process is unlocked.
                  </p>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() =>
                      setReceiveModal({ ...receiveModal, isOpen: false })
                    }
                    className="flex-1 py-3 bg-slate-100 text-slate-500 font-bold rounded-xl hover:bg-slate-200 transition-all uppercase text-[11px]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleHandshakeSubmit}
                    className="flex-1 py-3 bg-emerald-600 text-white font-black rounded-xl shadow-lg hover:bg-emerald-700 transition-all uppercase text-[11px]"
                  >
                    Confirm & Log Receipt
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CONFIRMATION DIALOG */}
        {confirmDialog.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden p-8 text-center animate-in zoom-in-95">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <FiAlertTriangle size={32} />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2">
                {confirmDialog.title}
              </h3>
              <p className="text-sm text-slate-500 font-medium mb-8">
                {confirmDialog.message}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() =>
                    setConfirmDialog({ ...confirmDialog, isOpen: false })
                  }
                  className="flex-1 py-3 bg-slate-50 text-slate-600 font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDialog.onConfirm}
                  className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
                >
                  Yes, Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TIMELINE MODAL */}
        {selectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
              <div className="px-6 py-4 border-b flex justify-between items-center bg-slate-50">
                <h3 className="font-bold text-slate-800 tracking-tight uppercase">
                  Production Timeline: {selectedJob.jobId}
                </h3>
                <button
                  onClick={() => setSelectedJob(null)}
                  className="p-2 hover:bg-slate-200 rounded-full"
                >
                  <FiX />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4">
                {selectedJob.timeline?.map((log, i) => (
                  <div
                    key={i}
                    className="flex gap-4 border-l-2 border-blue-100 pl-4 py-2"
                  >
                    <div className="flex-1">
                      <p className="text-[10px] text-slate-400 font-bold">
                        {new Date(log.timestamp || log.date).toLocaleString()}
                      </p>
                      <p className="text-sm font-bold text-slate-800">
                        {log.action || log.stage}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 bg-slate-50 p-3 rounded-lg border border-slate-100 whitespace-pre-line">
                        {log.details}
                      </p>
                      {log.performedBy && (
                        <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                          <FiUser size={10} /> Done by: {log.performedBy}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
