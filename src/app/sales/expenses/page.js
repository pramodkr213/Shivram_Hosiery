"use client";
import { useState, useEffect } from "react";
import { FiCheck, FiX, FiCreditCard, FiImage, FiMaximize2, FiChevronLeft, FiChevronRight } from "react-icons/fi"; 
import api from "@/utils/api";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  // 🟢 ARCHITECT FIX: States for Gallery Modal
  const [viewingReceipts, setViewingReceipts] = useState([]); 
  const [currentIdx, setCurrentIdx] = useState(0);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const res = await api.get("/sales/expenses");
      setExpenses(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error(error);
      setExpenses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchExpenses(); }, []);

  const handleExpenseStatus = async (id, status) => {
    try {
      await api.put(`/sales/expenses/${id}/status`, { status });
      fetchExpenses();
    } catch (error) { alert("Error updating status"); }
  };

  // Gallery Navigation
  const nextImg = () => setCurrentIdx((prev) => (prev + 1) % viewingReceipts.length);
  const prevImg = () => setCurrentIdx((prev) => (prev - 1 + viewingReceipts.length) % viewingReceipts.length);

  return (
    <div className="p-6 animate-in fade-in relative">
      
      {/* 🟢 MULTI-RECEIPT GALLERY MODAL */}
      {viewingReceipts.length > 0 && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/90 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="relative max-w-4xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in duration-300" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <p className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <FiImage className="text-blue-600" /> Receipt {currentIdx + 1} of {viewingReceipts.length}
                </p>
                <button onClick={() => setViewingReceipts([])} className="p-2 hover:bg-slate-200 rounded-full"><FiX size={20} /></button>
            </div>
            
            <div className="relative p-2 bg-slate-200 flex justify-center items-center h-[70vh]">
                {viewingReceipts.length > 1 && (
                  <>
                    <button onClick={prevImg} className="absolute left-4 z-10 p-3 bg-white/80 hover:bg-white rounded-full shadow-lg transition-all"><FiChevronLeft size={24} /></button>
                    <button onClick={nextImg} className="absolute right-4 z-10 p-3 bg-white/80 hover:bg-white rounded-full shadow-lg transition-all"><FiChevronRight size={24} /></button>
                  </>
                )}
                <img src={viewingReceipts[currentIdx]} alt="Receipt" className="max-w-full max-h-full object-contain rounded-lg shadow-lg" />
            </div>

            <div className="p-4 text-center bg-white flex justify-center gap-6">
                <a href={viewingReceipts[currentIdx]} target="_blank" className="text-xs font-bold text-blue-600 hover:underline">Open Original</a>
                <p className="text-[10px] text-slate-400 font-medium">Use arrows to switch images</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-between items-end mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Expenses</h1>
          <p className="text-slate-500 text-sm">Review sales claims and uploaded receipts.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-xs border-b">
            <tr>
              <th className="p-4">Date</th>
              <th className="p-4">Person</th>
              <th className="p-4">Description</th>
              <th className="p-4">Amount</th>
              <th className="p-4 text-center">Receipts</th> 
              <th className="p-4 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {expenses.map((exp) => (
              <tr key={exp._id} className="hover:bg-slate-50 transition-colors">
                <td className="p-4 text-slate-500 font-medium">{new Date(exp.date).toLocaleDateString()}</td>
                <td className="p-4 font-bold text-slate-800">{exp.salesPerson}</td>
                <td className="p-4">
                  <div className="font-bold text-slate-700">{exp.category}</div>
                  <div className="text-xs text-slate-500">{exp.description}</div>
                </td>
                <td className="p-4 font-mono font-bold text-slate-900">₹{Number(exp.amount).toLocaleString()}</td>

                <td className="p-4 text-center">
                  {/* 🟢 Updated to handle 'receiptUrls' array */}
                  {exp.receiptUrls && exp.receiptUrls.length > 0 ? (
                    <button onClick={() => { setViewingReceipts(exp.receiptUrls); setCurrentIdx(0); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg font-bold text-[10px] uppercase hover:bg-blue-100 transition-all border border-blue-100">
                      <FiMaximize2 /> View ({exp.receiptUrls.length})
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-300 font-bold italic">No Receipt</span>
                  )}
                </td>

                <td className="p-4 flex justify-center gap-2">
                  {exp.status === "Pending" ? (
                    <>
                      <button onClick={() => handleExpenseStatus(exp._id, "Approved")} className="p-2 bg-emerald-100 text-emerald-600 rounded-lg hover:bg-emerald-200 transition-colors"><FiCheck /></button>
                      <button onClick={() => handleExpenseStatus(exp._id, "Rejected")} className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"><FiX /></button>
                    </>
                  ) : (
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${exp.status === "Approved" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{exp.status}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}