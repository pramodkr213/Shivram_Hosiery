"use client";
import { useState, useEffect } from "react";
import { FiX, FiPlus, FiTrash2, FiSave, FiAlertCircle } from "react-icons/fi";
import api from "@/utils/api";

export default function StrategyModal({
  plan,
  onClose,
  onSuccess,
  isGlobal,
  aggregatedPlans,
}) {
  // 🟢 CALCULATE OPTIMAL PLANNING LIMITS
  // Handle Manual Plans vs Order Plans
  const isManual = plan.isManual || !plan._id;

  const totalOrder = plan.totalQtyToMake || 0;
  const alreadyPlanned = plan.plannedQty || 0;
  const alreadyDispatched = plan.dispatchedQty || 0;

  // Remaining for this specific order (For manual, it's the full quantity requested)
  const remainingForOrder = isManual
    ? totalOrder
    : isGlobal
    ? plan.unplannedQty
    : totalOrder - alreadyPlanned - alreadyDispatched;

  // Math for Inventory Health (Refill)
  const currentStock = plan.product?.stock?.warehouse || 0;
  const targetStock = plan.product?.stockAtLeast || 0;
  const refillNeeded = Math.max(0, targetStock - currentStock);

  // 🟢 NEW LIMIT: Order Needs + Inventory Health Needs
  // If manual, we assume the user already entered what they want, but we show refill for context
  const maxSuggestedToPlan = isManual
    ? totalOrder
    : remainingForOrder + refillNeeded;

  const [loading, setLoading] = useState(false);
  const [vendors, setVendors] = useState([]);

  // 🟢 INITIAL SPLIT QTY = Suggested Total (Order + Refill)
  const [splits, setSplits] = useState([
    {
      id: "init-1",
      qty: maxSuggestedToPlan,
      mode: "Manufacturing",
      routing: {
        cutting: { type: "In-House", vendorName: "" },
        stitching: { type: "Job Work", vendorName: "" },
        packing: { type: "In-House", vendorName: "" },
      },
      trading: { vendorId: "", cost: 0 },
    },
  ]);

  useEffect(() => {
    const fetchVendors = async () => {
      try {
        const res = await api.get("/procurement/vendors");
        setVendors(res.data);
      } catch (e) {
        console.error(e);
      }
    };
    fetchVendors();
  }, []);

  const jobWorkers = vendors.filter(
    (v) => v.category === "Job Worker" || v.category === "Jobwork"
  );
  const traders = vendors.filter(
    (v) => v.category === "Full Service Factory" || v.category === "Trading"
  );

  const addSplit = () => {
    const used = splits.reduce((acc, s) => acc + (Number(s.qty) || 0), 0);
    const remaining = maxSuggestedToPlan - used;

    setSplits([
      ...splits,
      {
        id: `split-${Date.now()}-${Math.random()}`,
        qty: remaining > 0 ? remaining : 0,
        mode: "Manufacturing",
        routing: {
          cutting: { type: "In-House", vendorName: "" },
          stitching: { type: "Job Work", vendorName: "" },
          packing: { type: "In-House", vendorName: "" },
        },
        trading: { vendorId: "", cost: 0 },
      },
    ]);
  };

  const removeSplit = (id) => {
    if (splits.length === 1) return alert("At least one split is required.");
    setSplits(splits.filter((s) => s.id !== id));
  };

  const updateSplit = (id, field, value) => {
    setSplits(splits.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  };

  const updateRouting = (id, stage, field, value) => {
    setSplits(
      splits.map((s) => {
        if (s.id !== id) return s;
        let newRouting = { ...s.routing };
        newRouting[stage] = { ...newRouting[stage], [field]: value };

        if (stage === "cutting") {
          newRouting.stitching = {
            ...newRouting.stitching,
            [field]: value,
          };
        }
        return { ...s, routing: newRouting };
      })
    );
  };

  const updateTrading = (id, field, value) => {
    setSplits(
      splits.map((s) =>
        s.id === id ? { ...s, trading: { ...s.trading, [field]: value } } : s
      )
    );
  };

  const totalAssigned = splits.reduce(
    (acc, s) => acc + (Number(s.qty) || 0),
    0
  );

  // Validation: Allow flexibility for manual plans
  const isValid =
    totalAssigned > 0 &&
    (isManual ? true : totalAssigned <= maxSuggestedToPlan);

  const handleSubmit = async () => {
    if (!isValid)
      return alert(
        `Total assigned (${totalAssigned}) cannot exceed the Suggested Plan (${maxSuggestedToPlan})`
      );

    setLoading(true);
    try {
      const formattedSplits = splits.map((s) => {
        const base = {
          qty: s.qty,
          mode: s.mode,
          type: s.mode === "Full-Buy" ? "Full-Buy" : "In-House",
        };

        if (s.mode === "Manufacturing") {
          base.routing = s.routing;
        } else {
          const t = s.trading || { vendorId: "", cost: 0 };
          base.vendorId = t.vendorId;
          base.cost = t.cost;
        }
        return base;
      });

      // 🟢 BRANCHED PAYLOAD: Manual vs Global vs Standard
      let payload = { splits: formattedSplits };

      if (isManual) {
        payload.productId = plan.product._id;
        payload.totalQty = plan.totalQtyToMake;
        payload.isManual = true;
      } else if (isGlobal && aggregatedPlans?.length) {
        payload.planIds = aggregatedPlans.map((p) => p._id);
        payload.planId = plan._id;
      } else {
        payload.planId = plan._id;
      }

      await api.post("/production/confirm-strategy", payload);
      onSuccess();
    } catch (error) {
      alert("Error: " + (error.response?.data?.msg || error.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div>
            <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              {isManual && (
                <span className="bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded uppercase">
                  Direct
                </span>
              )}
              Production Split Strategy
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {isManual
                ? `Planning stock for ${plan.product.name}`
                : "Plan for order fulfillment and inventory health."}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* 🟢 STATS HEADER */}
        <div className="grid grid-cols-4 gap-4 p-6 bg-blue-50 border-b border-blue-100">
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">
              {isManual ? "Requested" : "Order Pending"}
            </p>
            <p className="text-xl font-black text-slate-800">
              {remainingForOrder}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">
              Refill Needed
            </p>
            <p className="text-xl font-bold text-purple-600">+{refillNeeded}</p>
          </div>
          <div className="bg-white/50 p-2 rounded-lg border border-blue-100">
            <p className="text-[10px] font-bold text-blue-400 uppercase tracking-tight text-center">
              Suggested Plan
            </p>
            <p className="text-2xl font-black text-blue-700 text-center">
              {maxSuggestedToPlan}
            </p>
          </div>
          <div className="flex flex-col justify-center">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">
              Assigned Now
            </p>
            <p
              className={`text-xl font-black ${
                totalAssigned > maxSuggestedToPlan && !isManual
                  ? "text-red-600"
                  : "text-emerald-600"
              }`}
            >
              {totalAssigned}
            </p>
          </div>
        </div>

        {/* 🟢 WARNINGS */}
        {!isManual && totalAssigned > remainingForOrder && (
          <div className="px-6 py-2 bg-amber-50 border-b border-amber-100 flex items-center gap-2 text-amber-700 text-xs font-bold">
            <FiAlertCircle />
            <span>
              Note: You are planning {totalAssigned - remainingForOrder} units
              extra for warehouse stock.
            </span>
          </div>
        )}

        <div className="p-6 overflow-y-auto flex-grow bg-slate-50/50">
          <div className="space-y-4">
            {splits.map((split, index) => (
              <div
                key={split.id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-in slide-in-from-bottom-2"
              >
                <div className="p-3 bg-slate-100 border-b border-slate-200 flex flex-wrap gap-3 items-center">
                  <span className="bg-slate-800 text-white text-xs font-bold px-2 py-1 rounded">
                    #{index + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">
                      Qty:
                    </span>
                    <input
                      type="number"
                      className="w-20 p-1.5 text-center font-bold border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                      value={split.qty}
                      onChange={(e) =>
                        updateSplit(split.id, "qty", Number(e.target.value))
                      }
                    />
                  </div>
                  <select
                    className="p-1.5 text-sm font-bold border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                    value={split.mode}
                    onChange={(e) =>
                      updateSplit(split.id, "mode", e.target.value)
                    }
                  >
                    <option value="Manufacturing">
                      Manufacturing (Hybrid)
                    </option>
                    <option value="Full-Buy">Full Buy (Trading)</option>
                  </select>
                  <button
                    onClick={() => removeSplit(split.id)}
                    className="ml-auto text-slate-400 hover:text-red-600"
                  >
                    <FiTrash2 />
                  </button>
                </div>

                <div className="p-4">
                  {split.mode === "Full-Buy" ? (
                    <div className="flex gap-4 items-center">
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                          Select Trader / Factory
                        </label>
                        <div className="relative">
                          <select
                            className="w-full p-2 border border-purple-200 bg-purple-50 rounded text-sm font-medium appearance-none outline-none focus:ring-2 focus:ring-purple-200"
                            value={split.trading?.vendorId || ""}
                            onChange={(e) =>
                              updateTrading(
                                split.id,
                                "vendorId",
                                e.target.value
                              )
                            }
                          >
                            <option value="">-- Choose Vendor --</option>
                            {traders.map((v) => (
                              <option key={v._id} value={v._id}>
                                {v.name}
                              </option>
                            ))}
                          </select>
                          <div className="absolute right-3 top-3 text-purple-400 pointer-events-none text-xs">
                            ▼
                          </div>
                        </div>
                      </div>
                      <div className="w-32">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                          Cost/Unit
                        </label>
                        <input
                          type="number"
                          className="w-full p-2 border border-purple-200 bg-purple-50 rounded text-sm font-medium"
                          placeholder="0.00"
                          value={split.trading?.cost || 0}
                          onChange={(e) =>
                            updateTrading(split.id, "cost", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="border border-slate-100 rounded-lg overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 font-bold text-slate-500">
                          <tr>
                            <th className="p-2">Stage</th>
                            <th className="p-2">Source</th>
                            <th className="p-2">Vendor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {["cutting", "stitching", "packing"].map((stage) => {
                            const isStitching = stage === "stitching";
                            return (
                              <tr
                                key={stage}
                                className={isStitching ? "bg-slate-50/80" : ""}
                              >
                                <td className="p-2 font-bold capitalize text-slate-700 flex items-center gap-2">
                                  {stage}
                                  {isStitching && (
                                    <span className="text-[8px] bg-blue-100 text-blue-600 px-1 py-0.5 rounded font-black uppercase">
                                      Linked
                                    </span>
                                  )}
                                </td>
                                <td className="p-2">
                                  <select
                                    className={`w-full p-1 border rounded text-xs transition-all ${
                                      isStitching
                                        ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                        : "bg-white"
                                    }`}
                                    value={split.routing[stage].type}
                                    onChange={(e) =>
                                      updateRouting(
                                        split.id,
                                        stage,
                                        "type",
                                        e.target.value
                                      )
                                    }
                                    disabled={isStitching}
                                  >
                                    <option value="In-House">In-House</option>
                                    <option value="Job Work">Job Work</option>
                                  </select>
                                </td>
                                <td className="p-2">
                                  {split.routing[stage].type === "Job Work" ||
                                  split.routing[stage].type === "Job-Work" ? (
                                    <select
                                      className={`w-full p-1 border rounded text-xs transition-all ${
                                        isStitching
                                          ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                          : "border-amber-200 bg-amber-50 text-amber-900"
                                      }`}
                                      value={split.routing[stage].vendorName}
                                      onChange={(e) =>
                                        updateRouting(
                                          split.id,
                                          stage,
                                          "vendorName",
                                          e.target.value
                                        )
                                      }
                                      disabled={isStitching}
                                    >
                                      <option value="">Select JW</option>
                                      {jobWorkers.map((jw) => (
                                        <option key={jw._id} value={jw.name}>
                                          {jw.name}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className="text-slate-300 italic pl-2 text-[10px]">
                                      -
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <button
              onClick={addSplit}
              disabled={totalAssigned >= maxSuggestedToPlan && !isManual}
              className="w-full py-3 border-2 border-dashed border-slate-300 text-slate-400 font-bold rounded-xl hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-all flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FiPlus /> Add Another Split
            </button>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-slate-600 font-bold hover:bg-slate-200 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!isValid || loading}
            className="px-6 py-2.5 bg-slate-900 hover:bg-black text-white font-bold rounded-lg shadow-lg flex items-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              "Saving..."
            ) : (
              <>
                <FiSave /> Confirm Splits
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
