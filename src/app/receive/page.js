"use client";
import { useState, useEffect, useMemo } from "react";
import api from "@/utils/api";
import {
  FiClock, FiPlus, FiSave, FiFilter, FiRefreshCw, FiShield, FiAlertTriangle,
  FiCheckCircle, FiSearch, FiCheckSquare, FiPlusCircle, FiTag, FiBox, FiCalendar, FiFileText
} from "react-icons/fi";

// 🟢 MODAL: QC INSPECTION
const QCModal = ({ order, onClose, onSuccess, user }) => {
  const item = order.selectedItem; 
  // 🎯 FIX: Support both naming conventions for accurate calculation
  const orderedTotal = Number(item?.orderedQty || item?.qtyOrdered || 0);
  const receivedSoFar = Number(item?.receivedQty || 0);
  const remaining = orderedTotal - receivedSoFar;

  const [formData, setFormData] = useState({
    noOfBoxes: "",
    qtyPerBox: "",
    looseQty: "",
    sampleSize: "",
    rejectedQty: "",
    reason: "",
    lotNumber: "",
    billNumber: "", 
    receivedDate: new Date().toISOString().split('T')[0], 
    discountPercent: order.discountPercent || 0,
    gstPercent: order.gstPercent || 18,
  });

  const calculatedTotal =
    Number(formData.noOfBoxes || 0) * Number(formData.qtyPerBox || 0) +
    Number(formData.looseQty || 0);
  const [loading, setLoading] = useState(false);
  const extraPieces = Math.max(0, calculatedTotal - Math.max(0, remaining));

  const handleSubmit = async () => {
    if (calculatedTotal <= 0) return alert("Please enter valid Box/Loose quantities.");
    if (!formData.billNumber) return alert("Please enter the Bill/Invoice Number.");

    setLoading(true);
    try {
      const res = await api.put(`procurement/receive/${order._id}`, {
        itemId: item.item_id, 
        mode: "qc",
        qtyReceived: calculatedTotal,
        lotNumber: formData.lotNumber,
        billNumber: formData.billNumber, 
        receivedDate: formData.receivedDate, 
        qcBy: user?.name || "Unknown",
        sampleSize: formData.sampleSize,
        rejectedQty: formData.rejectedQty,
        reason: formData.reason,
        orderedQty: orderedTotal, 
        discountPercent: formData.discountPercent,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in overflow-y-auto">
      <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-300 my-auto max-h-[95vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 bg-purple-50 flex justify-between items-center shrink-0">
          <h3 className="font-bold text-lg text-purple-900 flex items-center gap-2">
            <FiShield /> QC Inspection
          </h3>
          <div className="text-xs font-bold text-purple-600 bg-purple-100 px-2 py-1 rounded">
            Inspector: {user?.name}
          </div>
        </div>
        
        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-1 mb-1"><FiCalendar /> Receipt Date</label>
              <input type="date" className="w-full border p-2 rounded font-bold text-sm bg-slate-50" value={formData.receivedDate} onChange={(e) => setFormData({ ...formData, receivedDate: e.target.value })} />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-1 mb-1"><FiFileText /> Bill / Invoice #</label>
              <input type="text" placeholder="Enter Bill No." className="w-full border p-2 rounded font-bold text-sm" value={formData.billNumber} onChange={(e) => setFormData({ ...formData, billNumber: e.target.value })} />
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded text-xs text-slate-500 border border-slate-200 flex justify-between items-center">
            <div>Checking: <span className="font-bold text-slate-800">{item?.itemName}</span></div>
            <div className="text-right">
                Pending: <span className="font-bold text-red-600">{Math.max(0, remaining)}</span>
                {extraPieces > 0 && <p className="text-orange-600 font-black animate-pulse flex items-center gap-1 justify-end"><FiPlusCircle /> +{extraPieces} Surplus</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Breakdown</p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Boxes</label>
                  <input type="number" className="w-full border p-2 rounded mt-1 font-bold text-sm" value={formData.noOfBoxes} onChange={(e) => setFormData({ ...formData, noOfBoxes: e.target.value })} />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Qty/Box</label>
                  <input type="number" className="w-full border p-2 rounded mt-1 font-bold text-sm" value={formData.qtyPerBox} onChange={(e) => setFormData({ ...formData, qtyPerBox: e.target.value })} />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-orange-600 uppercase ml-1">Loose</label>
                  <input type="number" className="w-full border p-2 rounded mt-1 font-bold text-sm bg-orange-50" value={formData.looseQty} onChange={(e) => setFormData({ ...formData, looseQty: e.target.value })} />
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-500">Total:</span>
                <span className="text-lg font-black text-slate-900">{calculatedTotal} Units</span>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase">Batch/Lot</label>
                <input type="text" className="w-full border p-2 rounded mt-1 uppercase text-sm" placeholder="Auto" value={formData.lotNumber} onChange={(e) => setFormData({ ...formData, lotNumber: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2 bg-blue-50 p-2 rounded border border-blue-100">
                <div>
                  <label className="text-[8px] font-black text-blue-600 uppercase">Disc (%)</label>
                  <input type="number" className="w-full border p-1 rounded text-xs font-bold" value={formData.discountPercent} onChange={(e) => setFormData({ ...formData, discountPercent: e.target.value })} />
                </div>
                <div>
                  <label className="text-[8px] font-black text-blue-600 uppercase">GST (%)</label>
                  <input type="number" className="w-full border p-1 rounded text-xs font-bold" value={formData.gstPercent} onChange={(e) => setFormData({ ...formData, gstPercent: e.target.value })} />
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 bg-purple-50/50 p-4 rounded border border-purple-100">
            <div>
              <label className="text-xs font-bold text-purple-700 uppercase">Sample Size</label>
              <input type="number" className="w-full border border-purple-200 p-2 rounded mt-1 font-bold" value={formData.sampleSize} onChange={(e) => setFormData({ ...formData, sampleSize: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-bold text-red-600 uppercase">Rejected Qty</label>
              <input type="number" className="w-full border border-red-200 p-2 rounded mt-1 font-bold text-red-600" value={formData.rejectedQty} onChange={(e) => setFormData({ ...formData, rejectedQty: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3 bg-slate-50 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-slate-600 font-bold hover:bg-slate-200 rounded text-sm transition-all">Cancel</button>
          <button onClick={handleSubmit} disabled={loading} className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded text-sm transition-all shadow-md active:scale-95">
            {loading ? "..." : "Confirm Receipt"}
          </button>
        </div>
      </div>
    </div>
  );
};

// 🟢 MODAL: DIRECT RECEIVE
const DirectReceiveModal = ({ order, onClose, onSuccess, user }) => {
  const item = order.selectedItem; 
  const orderedTotal = Number(item?.orderedQty || item?.qtyOrdered || 0);
  const receivedSoFar = Number(item?.receivedQty || 0);
  const remaining = orderedTotal - receivedSoFar;

  const [formData, setFormData] = useState({
    noOfBoxes: "",
    qtyPerBox: "",
    looseQty: "",
    lotNumber: "",
    billNumber: "", 
    receivedDate: new Date().toISOString().split('T')[0], 
    discountPercent: order.discountPercent || 0,
    gstPercent: order.gstPercent || 18,
  });
  const [loading, setLoading] = useState(false);

  const calculatedTotal =
    Number(formData.noOfBoxes || 0) * Number(formData.qtyPerBox || 0) +
    Number(formData.looseQty || 0);
  const extraPieces = Math.max(0, calculatedTotal - Math.max(0, remaining));

  const handleSubmit = async () => {
    if (calculatedTotal <= 0) return alert("Please enter valid Box/Loose quantities.");
    if (!formData.billNumber) return alert("Please enter the Bill/Invoice Number.");

    setLoading(true);
    try {
      const res = await api.put(`procurement/receive/${order._id}`, {
        itemId: item.item_id, 
        mode: "direct",
        qtyReceived: calculatedTotal,
        lotNumber: formData.lotNumber,
        billNumber: formData.billNumber, 
        receivedDate: formData.receivedDate, 
        qcBy: user?.name || "Direct",
        orderedQty: orderedTotal, 
        discountPercent: formData.discountPercent,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-300 my-auto max-h-[95vh] flex flex-col">
        <div className="bg-emerald-50 px-6 py-4 border-b border-emerald-100 flex justify-between items-center shrink-0">
          <div>
            <h3 className="font-bold text-emerald-800">Direct Intake: {item?.itemName}</h3>
            <p className="text-[10px] font-bold text-emerald-600 uppercase">Remaining: {Math.max(0, remaining)} units</p>
          </div>
          {extraPieces > 0 && <span className="bg-orange-500 text-white text-[10px] px-2 py-1 rounded-lg font-black animate-bounce">+{extraPieces} SURPLUS</span>}
        </div>
        
        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mb-1"><FiCalendar /> Receipt Date</label>
              <input type="date" className="w-full border p-2 rounded-xl font-bold text-sm bg-slate-50" value={formData.receivedDate} onChange={(e) => setFormData({ ...formData, receivedDate: e.target.value })} />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mb-1"><FiFileText /> Bill Number</label>
              <input type="text" placeholder="INV-XXX" className="w-full border p-2 rounded-xl font-bold text-sm bg-slate-50" value={formData.billNumber} onChange={(e) => setFormData({ ...formData, billNumber: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">Boxes</label>
              <input type="number" className="w-full border p-3 rounded-xl mt-1 font-bold" value={formData.noOfBoxes} onChange={(e) => setFormData({ ...formData, noOfBoxes: e.target.value })} />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">Qty/Box</label>
              <input type="number" className="w-full border p-3 rounded-xl mt-1 font-bold" value={formData.qtyPerBox} onChange={(e) => setFormData({ ...formData, qtyPerBox: e.target.value })} />
            </div>
          </div>
          <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
            <label className="text-[10px] font-bold text-orange-600 uppercase">Loose Pieces</label>
            <input type="number" className="w-full border-orange-200 border p-3 rounded-xl mt-1 font-black text-orange-700" value={formData.looseQty} onChange={(e) => setFormData({ ...formData, looseQty: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4 bg-blue-50 p-4 rounded-xl border border-blue-100">
            <div>
              <label className="text-[10px] font-black text-blue-600 uppercase">Disc (%)</label>
              <input type="number" className="w-full border p-2 rounded mt-1 font-bold bg-white" value={formData.discountPercent} onChange={(e) => setFormData({ ...formData, discountPercent: e.target.value })} />
            </div>
            <div>
              <label className="text-[10px] font-black text-blue-600 uppercase">GST (%)</label>
              <input type="number" className="w-full border p-2 rounded mt-1 font-bold bg-white" value={formData.gstPercent} onChange={(e) => setFormData({ ...formData, gstPercent: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
            <span className="text-xs font-bold text-slate-500 uppercase">Final Total Pcs</span>
            <span className="text-2xl font-black text-slate-900">{calculatedTotal}</span>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase">Batch ID</label>
            <input type="text" className="w-full border p-3 rounded-xl mt-1 font-mono text-sm uppercase" value={formData.lotNumber} onChange={(e) => setFormData({ ...formData, lotNumber: e.target.value })} />
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 flex justify-end gap-3 border-t border-slate-200 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-200 rounded-xl">Cancel</button>
          <button onClick={handleSubmit} disabled={loading || calculatedTotal === 0} className="px-6 py-2 text-sm font-black bg-emerald-600 text-white rounded-xl shadow-lg active:scale-95 transition-all">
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
      (o.vendor_id?.name || "").toLowerCase().includes(filter.toLowerCase()) ||
      (o.items || []).some(item => (item.itemName || "").toLowerCase().includes(filter.toLowerCase()))
  );

  const flattenedHistory = useMemo(() => {
    let flat = [];
    history.forEach((order) => {
      (order.items || []).forEach((item) => {
        (item.history || []).forEach((log) => {
          flat.push({
            // 🎯 FIXED: Map core details first...
            poId: order._id,
            itemName: item.itemName,
            vendor: order.vendor_id?.name || "Unknown",
            // ...then standard fallbacks...
            unitPrice: item.unitPrice,
            gstPercent: order.gstPercent,
            discountPercent: order.discountPercent,
            // ...and finally spread the actual log. 
            // This ensures historical values (like changed price or tax at time of delivery) win.
            ...log,
          });
        });
      });
    });
    return flat.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [history]);

  const filteredHistory = flattenedHistory.filter(
    (h) =>
      (h.itemName || "").toLowerCase().includes(historyFilter.toLowerCase()) ||
      (h.vendor || "").toLowerCase().includes(historyFilter.toLowerCase()) ||
      (h.receivedBy || "").toLowerCase().includes(historyFilter.toLowerCase()) ||
      (h.billNumber || "").toLowerCase().includes(historyFilter.toLowerCase()) 
  );

  return (
    <div className="p-6 space-y-8 bg-white min-h-screen pb-20">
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
              placeholder="Search Vendor or Item..."
              className="border p-2 rounded text-sm w-48 shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <button
              onClick={fetchData}
              className="p-2 bg-slate-100 border rounded hover:bg-slate-200 transition-colors"
            >
              <FiRefreshCw className={loading ? "animate-spin" : ""} />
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
                    {loading ? "Syncing..." : "No pending purchase orders found."}
                  </td>
                </tr>
              ) : (
                filteredOrders.flatMap((order) => 
                  (order.items || []).map((item, idx) => {
                    const ordered = Number(item.orderedQty || item.qtyOrdered || 0);
                    const received = Number(item.receivedQty || 0);
                    const remaining = ordered - received;

                    if (remaining <= 0) return null;

                    const gross = remaining * (item.unitPrice || 0);
                    const disc = gross * ((order.discountPercent || 0) / 100);
                    const taxable = gross - disc;
                    const finalPayable = taxable + (taxable * ((order.gstPercent || 18) / 100));

                    return (
                      <tr key={`${order._id}-${idx}`} className="hover:bg-blue-50/50 transition-colors group">
                        <td className="p-3 border-r font-mono text-[10px] text-slate-400 group-hover:text-blue-600 transition-colors">
                          {order._id.toString().substr(-6).toUpperCase()}
                        </td>
                        <td className="p-3 border-r">
                          <div className="font-black text-slate-800 text-xs">
                            {item.itemName || "Unnamed Item"}
                          </div>
                          <div className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">
                            {order.vendor_id?.name || "Unknown Vendor"}
                          </div>
                        </td>
                        <td className="p-3 border-r text-right font-mono font-bold text-slate-600 text-xs">
                          ₹{(item.unitPrice || 0).toLocaleString()}
                        </td>
                        <td className="p-3 border-r text-center">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[8px] font-black bg-blue-50 text-blue-600 px-1 rounded">GST: {order.gstPercent || 18}%</span>
                            <span className="text-[8px] font-black bg-orange-50 text-orange-600 px-1 rounded">DISC: {order.discountPercent || 0}%</span>
                          </div>
                        </td>
                        <td className="p-3 border-r text-right font-mono text-red-600 font-black bg-red-50/30">
                          {remaining}
                        </td>
                        <td className="p-3 border-r text-right font-mono font-black text-blue-700 bg-blue-50/30">
                          ₹{finalPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-2 text-center">
                          <div className="flex gap-1.5 justify-center">
                            <button
                              onClick={() => setDirectModal({ ...order, selectedItem: item })}
                              className="bg-white border border-emerald-200 text-emerald-600 hover:bg-emerald-600 hover:text-white p-2 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 transition-all active:scale-90"
                            >
                              <FiPlus /> Direct
                            </button>
                            <button
                              onClick={() => setQcModal({ ...order, selectedItem: item })}
                              className="bg-white border border-purple-200 text-purple-600 hover:bg-purple-600 hover:text-white p-2 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 transition-all active:scale-90"
                            >
                              <FiShield /> QC
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-4 pt-8 border-t border-slate-200">
        <div className="flex justify-between items-end">
          <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
            <FiCheckSquare /> Reception History
          </h3>
          <div className="relative">
            <FiSearch className="absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Item, Vendor, User or Bill..."
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              className="pl-10 p-2 border border-slate-300 rounded text-sm w-72 shadow-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="border border-slate-300 rounded overflow-hidden shadow-sm max-h-[500px] overflow-y-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-300 sticky top-0 z-10 shadow-sm">
              <tr>
                <th className="p-3 border-r">Date / Item</th>
                <th className="p-3 border-r">Bill / Inv #</th>
                <th className="p-3 border-r text-right">Rec Qty</th>
                <th className="p-3 border-r text-right text-emerald-700">
                  Batch Value
                </th>
                <th className="p-3 border-r">User</th>
                <th className="p-3 text-center">Batch ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.length === 0 ? (
                <tr><td colSpan="6" className="p-6 text-center text-slate-400 italic">No history found matching search criteria.</td></tr>
              ) : (
                filteredHistory.map((log, idx) => {
                  const unitPrice = log.unitPrice || 0;
                  const qty = log.qty || 0;
                  const gst = log.gstPercent || 18;
                  const disc = log.discountPercent || 0;

                  const subtotal = qty * unitPrice;
                  const taxable = subtotal - (subtotal * (disc / 100));
                  // 🎯 FALLBACK: Use totalBatchValue if saved, otherwise calculate manually
                  const confirmedValue = log.totalBatchValue || (taxable + (taxable * (gst / 100)));

                  return (
                    <tr key={`${log.lotNumber || idx}-${idx}`} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 border-r">
                        <div className="text-[10px] text-slate-400 font-mono">{new Date(log.date).toLocaleDateString()}</div>
                        <div className="font-bold text-slate-800 text-xs">{log.itemName}</div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase">{log.vendor}</div>
                      </td>
                      <td className="p-3 border-r font-mono text-xs text-blue-600 font-bold">
                        {log.billNumber || "--"}
                      </td>
                      <td className="p-3 border-r text-right font-mono font-bold text-emerald-600">+{qty}</td>
                      <td className="p-3 border-r text-right font-mono font-black text-emerald-700 bg-emerald-50/30">
                        ₹{Number(confirmedValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3 border-r text-xs font-bold text-slate-700">{log.receivedBy || "N/A"}</td>
                      <td className="p-3 text-center font-mono text-[10px] text-slate-400 uppercase">{log.lotNumber || "No Lot"}</td>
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