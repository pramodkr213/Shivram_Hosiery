"use client";
import { useState, useEffect, useMemo } from "react";
import api from "@/utils/api";
import {
  FiClock,
  FiPlus,
  FiSave,
  FiFilter,
  FiRefreshCw,
  FiShield,
  FiAlertTriangle,
  FiCheckCircle,
  FiSearch,
  FiCheckSquare,
  FiPlusCircle,
  FiTag,
  FiBox,
} from "react-icons/fi";

// 🟢 MODAL: QC INSPECTION
const QCModal = ({ order, onClose, onSuccess, user }) => {
  const remaining = order.orderedQty - order.receivedQty;
  const [formData, setFormData] = useState({
    noOfBoxes: "",
    qtyPerBox: "",
    looseQty: "",
    sampleSize: "",
    rejectedQty: "",
    reason: "",
    lotNumber: "",
    discountPercent: order.discountPercent || 0,
    gstPercent: order.gstPercent || 18,
  });

  const calculatedTotal =
    Number(formData.noOfBoxes || 0) * Number(formData.qtyPerBox || 0) +
    Number(formData.looseQty || 0);
  const [loading, setLoading] = useState(false);

  const extraPieces = Math.max(0, calculatedTotal - Math.max(0, remaining));

  const rejectionRate = formData.sampleSize
    ? (
        (Number(formData.rejectedQty) / Number(formData.sampleSize)) *
        100
      ).toFixed(1)
    : 0;
  const isHighFailure = rejectionRate > 20;

  const handleSubmit = async () => {
    if (calculatedTotal <= 0)
      return alert("Please enter valid Box/Loose quantities.");

    setLoading(true);
    try {
      const res = await api.put(`procurement/receive/${order._id}`, {
        mode: "qc",
        qtyReceived: calculatedTotal,
        lotNumber: formData.lotNumber,
        qcBy: user?.name || "Unknown",
        sampleSize: formData.sampleSize,
        rejectedQty: formData.rejectedQty,
        reason: formData.reason,
        orderedQty: order.orderedQty,
        discountPercent: formData.discountPercent, // 🟢 Financial Overrides
        gstPercent: formData.gstPercent,
        breakdown: {
          noOfBoxes: formData.noOfBoxes,
          qtyPerBox: formData.qtyPerBox,
          looseQty: formData.looseQty,
        },
      });
      alert(res.data.msg);
      onSuccess();
    } catch (error) {
      alert("Error: " + (error.response?.data?.msg || error.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-300">
        <div className="px-6 py-4 border-b border-slate-200 bg-purple-50 flex justify-between items-center">
          <h3 className="font-bold text-lg text-purple-900 flex items-center gap-2">
            <FiShield /> QC Inspection
          </h3>
          <div className="text-xs font-bold text-purple-600 bg-purple-100 px-2 py-1 rounded">
            Inspector: {user?.name}
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-slate-50 p-3 rounded text-xs text-slate-500 mb-2 border border-slate-200 flex justify-between items-center">
            <div>
              Checking:{" "}
              <span className="font-bold text-slate-800">{order.itemName}</span>
            </div>
            <div className="text-right">
              <p>
                Pending:{" "}
                <span className="font-bold text-red-600">
                  {Math.max(0, remaining)}
                </span>
              </p>
              {extraPieces > 0 && (
                <p className="text-orange-600 font-black animate-pulse flex items-center gap-1 justify-end">
                  <FiPlusCircle /> +{extraPieces} Surplus
                </p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Breakdown
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">
                    Boxes
                  </label>
                  <input
                    type="number"
                    className="w-full border p-2 rounded mt-1 font-bold"
                    value={formData.noOfBoxes}
                    onChange={(e) =>
                      setFormData({ ...formData, noOfBoxes: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">
                    Qty/Box
                  </label>
                  <input
                    type="number"
                    className="w-full border p-2 rounded mt-1 font-bold"
                    value={formData.qtyPerBox}
                    onChange={(e) =>
                      setFormData({ ...formData, qtyPerBox: e.target.value })
                    }
                  />
                </div>
                <div className="bg-orange-50 p-1 rounded-lg">
                  <label className="text-[10px] font-bold text-orange-600 uppercase ml-1">
                    Loose
                  </label>
                  <input
                    type="number"
                    className="w-full border p-2 rounded mt-1 font-bold"
                    value={formData.looseQty}
                    onChange={(e) =>
                      setFormData({ ...formData, looseQty: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-500">
                  Total Calculation:
                </span>
                <span className="text-lg font-black text-slate-900">
                  {calculatedTotal} Units
                </span>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase">
                  Batch
                </label>
                <input
                  type="text"
                  className="w-full border p-2 rounded mt-1 uppercase"
                  placeholder="Auto"
                  value={formData.lotNumber}
                  onChange={(e) =>
                    setFormData({ ...formData, lotNumber: e.target.value })
                  }
                />
              </div>
              {/* 🟢 Financial Overrides in QC Modal */}
              <div className="grid grid-cols-2 gap-2 bg-blue-50 p-2 rounded border border-blue-100">
                <div>
                  <label className="text-[8px] font-black text-blue-600 uppercase">
                    Disc (%)
                  </label>
                  <input
                    type="number"
                    className="w-full border p-1 rounded text-xs font-bold"
                    value={formData.discountPercent}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        discountPercent: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="text-[8px] font-black text-blue-600 uppercase">
                    GST (%)
                  </label>
                  <input
                    type="number"
                    className="w-full border p-1 rounded text-xs font-bold"
                    value={formData.gstPercent}
                    onChange={(e) =>
                      setFormData({ ...formData, gstPercent: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 bg-purple-50/50 p-4 rounded border border-purple-100">
            <div>
              <label className="text-xs font-bold text-purple-700 uppercase">
                Sample Size
              </label>
              <input
                type="number"
                className="w-full border border-purple-200 p-2 rounded mt-1 font-bold"
                value={formData.sampleSize}
                onChange={(e) =>
                  setFormData({ ...formData, sampleSize: e.target.value })
                }
              />
            </div>
            <div>
              <label className="text-xs font-bold text-red-600 uppercase">
                Rejected Qty
              </label>
              <input
                type="number"
                className="w-full border border-red-200 p-2 rounded mt-1 font-bold text-red-600"
                value={formData.rejectedQty}
                onChange={(e) =>
                  setFormData({ ...formData, rejectedQty: e.target.value })
                }
              />
            </div>
          </div>
        </div>
        <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-slate-600 font-bold hover:bg-slate-200 rounded text-sm"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded text-sm"
          >
            {loading ? "..." : "Confirm Receipt"}
          </button>
        </div>
      </div>
    </div>
  );
};

// 🟢 MODAL: DIRECT RECEIVE
const DirectReceiveModal = ({ order, onClose, onSuccess, user }) => {
  const remaining = order.orderedQty - order.receivedQty;
  const [formData, setFormData] = useState({
    noOfBoxes: "",
    qtyPerBox: "",
    looseQty: "",
    lotNumber: "",
    discountPercent: order.discountPercent || 0,
    gstPercent: order.gstPercent || 18,
  });
  const [loading, setLoading] = useState(false);

  const calculatedTotal =
    Number(formData.noOfBoxes || 0) * Number(formData.qtyPerBox || 0) +
    Number(formData.looseQty || 0);
  const extraPieces = Math.max(0, calculatedTotal - Math.max(0, remaining));

  const handleSubmit = async () => {
    if (calculatedTotal <= 0)
      return alert("Please enter valid Box/Loose quantities.");
    setLoading(true);
    try {
      const res = await api.put(`procurement/receive/${order._id}`, {
        mode: "direct",
        qtyReceived: calculatedTotal,
        lotNumber: formData.lotNumber,
        qcBy: user?.name || "Direct",
        orderedQty: order.orderedQty,
        discountPercent: formData.discountPercent, // 🟢 Financial Overrides
        gstPercent: formData.gstPercent,
        breakdown: {
          noOfBoxes: formData.noOfBoxes,
          qtyPerBox: formData.qtyPerBox,
          looseQty: formData.looseQty,
        },
      });
      alert(res.data.msg);
      onSuccess();
    } catch (error) {
      alert("Error: " + (error.response?.data?.msg || error.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-300">
        <div className="bg-emerald-50 px-6 py-4 border-b border-emerald-100 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-emerald-800">Direct Stock Intake</h3>
            <p className="text-[10px] font-bold text-emerald-600 uppercase">
              PO Balance: {Math.max(0, remaining)} units
            </p>
          </div>
          {extraPieces > 0 && (
            <span className="bg-orange-500 text-white text-[10px] px-2 py-1 rounded-lg font-black animate-bounce">
              +{extraPieces} SURPLUS
            </span>
          )}
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                Boxes
              </label>
              <input
                type="number"
                className="w-full border p-3 rounded-xl mt-1 font-bold"
                value={formData.noOfBoxes}
                onChange={(e) =>
                  setFormData({ ...formData, noOfBoxes: e.target.value })
                }
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">
                Qty/Box
              </label>
              <input
                type="number"
                className="w-full border p-3 rounded-xl mt-1 font-bold"
                value={formData.qtyPerBox}
                onChange={(e) =>
                  setFormData({ ...formData, qtyPerBox: e.target.value })
                }
              />
            </div>
          </div>
          <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
            <label className="text-[10px] font-bold text-orange-600 uppercase">
              Loose Pieces
            </label>
            <input
              type="number"
              className="w-full border-orange-200 border p-3 rounded-xl mt-1 font-black text-orange-700"
              value={formData.looseQty}
              onChange={(e) =>
                setFormData({ ...formData, looseQty: e.target.value })
              }
            />
          </div>
          {/* 🟢 Financial Overrides in Direct Modal */}
          <div className="grid grid-cols-2 gap-4 bg-blue-50 p-4 rounded-xl border border-blue-100">
            <div>
              <label className="text-[10px] font-black text-blue-600 uppercase">
                Disc (%)
              </label>
              <input
                type="number"
                className="w-full border p-2 rounded mt-1 font-bold bg-white"
                value={formData.discountPercent}
                onChange={(e) =>
                  setFormData({ ...formData, discountPercent: e.target.value })
                }
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-blue-600 uppercase">
                GST (%)
              </label>
              <input
                type="number"
                className="w-full border p-2 rounded mt-1 font-bold bg-white"
                value={formData.gstPercent}
                onChange={(e) =>
                  setFormData({ ...formData, gstPercent: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
            <span className="text-xs font-bold text-slate-500 uppercase">
              Final Total Pcs
            </span>
            <span className="text-2xl font-black text-slate-900">
              {calculatedTotal}
            </span>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase">
              Batch ID
            </label>
            <input
              type="text"
              className="w-full border p-3 rounded-xl mt-1 font-mono text-sm uppercase"
              value={formData.lotNumber}
              onChange={(e) =>
                setFormData({ ...formData, lotNumber: e.target.value })
              }
            />
          </div>
        </div>
        <div className="px-6 py-4 bg-slate-50 flex justify-end gap-3 border-t border-slate-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-200 rounded-xl"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || calculatedTotal === 0}
            className="px-6 py-2 text-sm font-black bg-emerald-600 text-white rounded-xl"
          >
            {loading ? "Receiving..." : "Confirm Receipt"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default function ReceiveStockPage() {
  const [orders, setOrders] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [directModal, setDirectModal] = useState(null);
  const [qcModal, setQcModal] = useState(null);
  const [user, setUser] = useState(null);
  const [filter, setFilter] = useState("");
  const [historyFilter, setHistoryFilter] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [openRes, histRes] = await Promise.all([
        api.get("/procurement/open-orders"),
        api.get("/procurement/received-history"),
      ]);
      setOrders(openRes.data);
      setHistory(histRes.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const stored = localStorage.getItem("userInfo");
    if (stored) setUser(JSON.parse(stored));
  }, []);

  const filteredOrders = orders.filter(
    (o) =>
      (o.itemName || "").toLowerCase().includes(filter.toLowerCase()) ||
      (o.vendor_id?.name || "").toLowerCase().includes(filter.toLowerCase())
  );

  const flattenedHistory = useMemo(() => {
    let flat = [];
    history.forEach((order) => {
      if (order.history && order.history.length > 0) {
        order.history.forEach((log) => {
          flat.push({
            poId: order._id,
            itemName: order.itemName,
            vendor: order.vendor_id?.name || "Unknown",
            unitPrice: order.unitPrice, // 🟢 Map Unit Price to history
            ...log,
          });
        });
      }
    });
    return flat.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [history]);

  const filteredHistory = flattenedHistory.filter(
    (h) =>
      (h.itemName || "").toLowerCase().includes(historyFilter.toLowerCase()) ||
      (h.vendor || "").toLowerCase().includes(historyFilter.toLowerCase()) ||
      (h.receivedBy || "").toLowerCase().includes(historyFilter.toLowerCase())
  );

  return (
    <div className="p-6 space-y-8 bg-white min-h-screen pb-20">
      {/* 1. OPEN ORDERS SECTION */}
      <div className="space-y-4">
        <div className="flex justify-between items-end border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-2xl font-black text-slate-800">
              Pending Receipts (GRN)
            </h1>
            <p className="text-slate-500 text-sm">
              Action items requiring receipt.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search..."
              className="border p-2 rounded text-sm w-48"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <button
              onClick={fetchData}
              className="p-2 bg-slate-100 border rounded hover:bg-slate-200"
            >
              <FiRefreshCw />
            </button>
          </div>
        </div>

        <div className="border border-slate-300 rounded overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-100 text-slate-600 border-b border-slate-300">
              <tr>
                <th className="p-3 font-bold border-r">PO #</th>
                <th className="p-3 font-bold border-r">Item Details</th>
                <th className="p-3 font-bold border-r text-right">
                  Unit Price
                </th>
                <th className="p-3 font-bold border-r text-center text-[10px]">
                  Tax / Disc
                </th>
                <th className="p-3 font-bold border-r text-right">Bal Qty</th>
                <th className="p-3 font-bold border-r text-right text-blue-600">
                  Total Payable
                </th>
                <th className="p-3 font-bold text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-6 text-center text-slate-400">
                    No pending orders.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                    const remaining = Number(order.orderedQty || 0) - Number(order.receivedQty || 0);
                    const gross = remaining * (order.unitPrice || 0);
                    const discountAmount = gross * ((order.discountPercent || 0) / 100);
                    const taxable = gross - discountAmount;
                    const finalPayable = taxable + (taxable * ((order.gstPercent || 18) / 100));

                  return (
                    <tr
                      key={order._id}
                      className="hover:bg-blue-50 transition-colors"
                    >
                      <td className="p-3 border-r font-mono text-xs text-slate-500">
                        {order._id.substr(-6)}
                      </td>
                      <td className="p-3 border-r">
                        <div className="font-bold text-slate-800">
                          {order.itemName}
                        </div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase">
                          {order.vendor_id?.name}
                        </div>
                      </td>
                      <td className="p-3 border-r text-right font-mono font-bold text-slate-600">
                        ₹{order.unitPrice}
                      </td>
                      <td className="p-3 border-r text-center">
                        <div className="text-[9px] font-black text-slate-500">
                          G: {order.gstPercent || 18}%
                        </div>
                        <div className="text-[9px] font-black text-slate-500">
                          D: {order.discountPercent || 0}%
                        </div>
                      </td>
                      <td className="p-3 border-r text-right font-mono text-red-600 font-bold bg-red-50/30">
                        {remaining}
                      </td>
                      <td className="p-3 border-r text-right font-mono font-black text-blue-700 bg-blue-50/30">
                        ₹{finalPayable.toLocaleString()}
                      </td>
                      <td className="p-2 text-center flex gap-2 justify-center">
                        <button
                          onClick={() => setDirectModal(order)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1.5 rounded text-xs font-bold flex items-center gap-1"
                        >
                          <FiPlus /> Direct
                        </button>
                        <button
                          onClick={() => setQcModal(order)}
                          className="bg-purple-600 hover:bg-purple-700 text-white px-2 py-1.5 rounded text-xs font-bold flex items-center gap-1"
                        >
                          <FiShield /> QC
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. HISTORY SECTION */}
      <div className="space-y-4 pt-8 border-t border-slate-200">
        <div className="flex justify-between items-end">
          <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
            <FiCheckSquare /> Reception History
          </h3>
          <div className="relative">
            <FiSearch className="absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search..."
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              className="pl-10 p-2 border border-slate-300 rounded text-sm w-64"
            />
          </div>
        </div>

        <div className="border border-slate-300 rounded overflow-hidden shadow-sm max-h-[400px] overflow-y-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-300 sticky top-0 z-10 shadow-sm">
              <tr>
                <th className="p-3 border-r">Date / Item</th>
                <th className="p-3 border-r text-right">Rec Qty</th>
                <th className="p-3 border-r text-right">Unit Price</th>
                <th className="p-3 border-r text-center text-[10px]">
                  Tax / Disc
                </th>
                <th className="p-3 border-r text-right text-emerald-700">
                  Batch Value
                </th>
                <th className="p-3 border-r">User</th>
                <th className="p-3 text-center">Batch ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-6 text-center text-slate-400">
                    No history found.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((log, idx) => {
                  // 🟢 Fetch stored value from backend log or calculate
                  const confirmedValue =
                    log.totalBatchValue || log.qty * (log.unitPrice || 0);

                  return (
                    <tr
                      key={idx}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="p-3 border-r">
                        <div className="text-[10px] text-slate-400 font-mono">
                          {new Date(log.date).toLocaleDateString()}
                        </div>
                        <div className="font-bold text-slate-800 text-xs">
                          {log.itemName}
                        </div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase">
                          {log.vendor}
                        </div>
                      </td>
                      <td className="p-3 border-r text-right font-mono font-bold text-emerald-600">
                        +{log.qty}
                      </td>
                      <td className="p-3 border-r text-right font-mono text-xs text-slate-500">
                        ₹{log.unitPrice || "--"}
                      </td>
                      <td className="p-3 border-r text-center">
                        <div className="text-[9px] font-bold text-slate-400">
                          G: {log.gstPercent || 18}%
                        </div>
                        <div className="text-[9px] font-bold text-slate-400">
                          D: {log.discountPercent || 0}%
                        </div>
                      </td>
                      <td className="p-3 border-r text-right font-mono font-black text-emerald-700 bg-emerald-50/30">
                        ₹{confirmedValue.toLocaleString()}
                      </td>
                      <td className="p-3 border-r text-xs font-bold text-slate-700">
                        {log.receivedBy}
                      </td>
                      <td className="p-3 text-center font-mono text-[10px] text-slate-400 uppercase">
                        {log.lotNumber}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {directModal && (
        <DirectReceiveModal
          order={directModal}
          onClose={() => setDirectModal(null)}
          onSuccess={() => {
            setDirectModal(null);
            fetchData();
          }}
          user={user}
        />
      )}
      {qcModal && (
        <QCModal
          order={qcModal}
          user={user}
          onClose={() => setQcModal(null)}
          onSuccess={() => {
            setQcModal(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}
