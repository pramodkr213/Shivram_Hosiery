'use client';
import { useState, useEffect, useMemo } from 'react';
import {
  FiScissors, FiCheckCircle, FiTrash2, FiClock,
  FiLayers, FiList, FiBox, FiTruck, FiActivity,
  FiPlus, FiX, FiSearch, FiAlertCircle, FiArrowRight, FiArrowLeft,
  FiShoppingBag, FiPackage, FiShoppingCart
} from 'react-icons/fi';
import StrategyModal from './StrategyModal';
import api from '@/utils/api';
import AuthGuard from '@/components/AuthGuard';
import Link from 'next/link';

export default function ProductionPage() {
  const [plans, setPlans] = useState([]);
  const [products, setProducts] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [viewMode, setViewMode] = useState('normal');

  const [rmSearchQuery, setRmSearchQuery] = useState("");
  const [showManualPicker, setShowManualPicker] = useState(false);
  const [manualSearchQuery, setManualSearchQuery] = useState("");
  const [selectedManualProduct, setSelectedManualProduct] = useState(null);
  const [manualQty, setManualQty] = useState("100");

  const [statusMsg, setStatusMsg] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    fetchData();
    if (statusMsg) {
      const timer = setTimeout(() => setStatusMsg(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [statusMsg]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pRes, prodRes, matRes] = await Promise.all([
        api.get('/production/pending'),
        api.get('/products'),
        api.get('/inventory/stock')
      ]);
      setPlans(pRes.data);
      setProducts(prodRes.data);
      setMaterials(matRes.data);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const res = await api.get('/production/pending');
      setPlans(res.data);
    } catch (e) { console.error(e); }
  };

  const deletePlan = async (id) => {
    try {
      await api.delete(`/production/${id}`);
      setDeletingId(null);
      setStatusMsg({ type: 'success', text: 'Plan deleted successfully' });
      fetchPlans();
    } catch (error) {
      setPlans(plans.filter(p => p._id !== id));
      setDeletingId(null);
    }
  };

  const handleInitiateManualPlan = () => {
    if (!manualQty || isNaN(manualQty) || Number(manualQty) <= 0) {
      setStatusMsg({ type: 'error', text: 'Please enter a valid quantity' });
      return;
    }
    const manualPlan = {
      _id: null,
      isManual: true,
      product: selectedManualProduct,
      totalQtyToMake: Number(manualQty),
      plannedQty: 0,
      dispatchedQty: 0,
      unplannedQty: Number(manualQty)
    };
    setSelectedPlan(manualPlan);
    setShowManualPicker(false);
    setSelectedManualProduct(null);
    setManualQty("100");
    setManualSearchQuery("");
  };

  const filteredManualProducts = products.filter(p =>
    p.name.toLowerCase().includes(manualSearchQuery.toLowerCase()) ||
    p.sku.toLowerCase().includes(manualSearchQuery.toLowerCase())
  );

  const globalPlans = useMemo(() => {
    const groups = {};
    plans.forEach(plan => {
      const prodId = plan.product?._id || 'unknown';
      if (!groups[prodId]) {
        groups[prodId] = {
          _id: `GLOBAL-${prodId}`,
          isGlobal: true,
          product: plan.product,
          totalQtyToMake: 0,
          plannedQty: 0,
          dispatchedQty: 0,
          unplannedQty: 0,
          count: 0,
          aggregatedPlans: [],
          linkedJobIds: []
        };
      }
      const total = plan.totalQtyToMake;
      const planned = plan.plannedQty || 0;
      const dispatched = plan.dispatchedQty || 0;
      const unplanned = Math.max(0, total - planned - dispatched);
      groups[prodId].totalQtyToMake += total;
      groups[prodId].plannedQty += planned;
      groups[prodId].dispatchedQty += dispatched;
      groups[prodId].unplannedQty += unplanned;
      groups[prodId].count += 1;
      groups[prodId].aggregatedPlans.push(plan);
      if (plan.linkedJobIds && plan.linkedJobIds.length > 0) {
        groups[prodId].linkedJobIds.push(...plan.linkedJobIds);
      }
    });
    return Object.values(groups);
  }, [plans]);

  // 🟢 FIXED LOGIC: Ensures BOM data is read correctly from nested objects
  const purchaseRMData = useMemo(() => {
    const requirements = {};

    plans.forEach(plan => {
      // Calculate demand: Total order minus already dispatched
      const demandQty = plan.totalQtyToMake - (plan.dispatchedQty || 0);
      if (demandQty <= 0) return;

      // Try to find the BOM in the product object
      const productBOM = plan.product?.bom || [];

      productBOM.forEach(item => {
        // Get ID whether material is already populated or just an ID string
        const matId = item.material?._id?.toString() || item.material?.toString();
        if (!matId) return;

        const neededForThisOrder = (Number(item.quantity || 0) * demandQty);
        requirements[matId] = (requirements[matId] || 0) + neededForThisOrder;
      });
    });

    return materials.map(mat => {
      const matIdStr = mat._id.toString();
      const reqQty = requirements[matIdStr] || 0;
      const stock = Number(mat.stock?.current || 0);
      const onOrder = Number(mat.stock?.onOrder || 0);
      const totalAvailable = stock + onOrder;

      return {
        id: matIdStr,
        name: mat.name,
        required: reqQty,
        stockPO: totalAvailable,
        netBalance: totalAvailable - reqQty,
        unit: mat.unit || 'unit'
      };
    });
  }, [plans, materials]);

  const purchaseFGData = useMemo(() => {
    const requirements = {};
    plans.forEach(plan => {
      const prodId = plan.product?._id?.toString();
      if (!prodId) return;
      const demandQty = plan.totalQtyToMake - (plan.dispatchedQty || 0);
      requirements[prodId] = (requirements[prodId] || 0) + demandQty;
    });

    return products.map(prod => {
      const prodIdStr = prod._id.toString();
      const reqQty = requirements[prodIdStr] || 0;
      const stock = Number(prod.stock?.warehouse || 0);
      const reserved = Number(prod.stock?.reserved || 0);
      const totalAvailable = stock + reserved;

      return {
        id: prodIdStr,
        name: prod.name,
        sku: prod.sku,
        required: reqQty,
        stockPO: totalAvailable,
        netBalance: totalAvailable - reqQty
      };
    });
  }, [plans, products]);

  const filteredRM = purchaseRMData.filter(rm =>
    rm.name.toLowerCase().includes(rmSearchQuery.toLowerCase())
  );

  const handleGlobalSuccess = async () => {
    setSelectedPlan(null);
    setStatusMsg({ type: 'success', text: 'Batch Strategy Applied Successfully! ✅' });
    fetchPlans();
  };

  const getHealthColor = (status) => {
    switch (status) {
      case 'CRITICAL': return 'bg-red-100 text-red-700 border-red-200';
      case 'MEDIUM': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'OPTIMAL': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'EXCESS': return 'bg-blue-100 text-blue-700 border-blue-200';
      default: return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  return (
    <AuthGuard requiredPermission="production">
      <div className="space-y-8 animate-in ml-7 fade-in duration-500 max-w-[1800px] mx-auto relative">

        {statusMsg && (
          <div className={`fixed top-6 right-6 z-[100] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-right-10 border ${statusMsg.type === 'success' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-rose-600 border-rose-500 text-white'
            }`}>
            {statusMsg.type === 'success' ? <FiCheckCircle size={20} /> : <FiAlertCircle size={20} />}
            <span className="font-bold text-sm">{statusMsg.text}</span>
          </div>
        )}

        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight text-left">Planner Dashboard</h1>
            <p className="text-slate-800 mt-2 text-md font-bold">Synchronize production plans with procurement requirements.</p>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => setShowManualPicker(true)} className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-md font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100">
              <FiPlus /> Manual Plan
            </button>

            <div className="bg-slate-100 p-1 rounded-xl flex font-bold text-md uppercase tracking-wider">
              <button onClick={() => setViewMode('normal')} className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${viewMode === 'normal' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                <FiList /> Order Plans
              </button>
              <button onClick={() => setViewMode('global')} className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${viewMode === 'global' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                <FiLayers /> Global Batch
              </button>
              <button onClick={() => setViewMode('purchaseRM')} className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${viewMode === 'purchaseRM' ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                <FiShoppingCart /> Purchase Plan RM
              </button>
              <button onClick={() => setViewMode('purchaseFG')} className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${viewMode === 'purchaseFG' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                <FiShoppingCart /> Purchase Plan FG
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 font-medium italic animate-pulse">Analyzing demand vectors...</div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">

            {(viewMode === 'normal' || viewMode === 'global') && (
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 text-slate-800 font-bold uppercase text-lg tracking-wider">
                  <tr>
                    <th className="p-4 border-b w-48">Ref / Order</th>
                    <th className="p-4 border-b">Product Info</th>
                    <th className="p-4 border-b text-center w-32 bg-slate-100/50">Inv. Health</th>
                    <th className="p-4 border-b text-center w-24 bg-slate-100/50">Stock</th>
                    <th className="p-4 border-b text-right">Order Qty</th>
                    <th className="p-4 border-b text-right text-orange-600">Dispatched</th>
                    <th className="p-4 border-b text-right text-red-600 bg-red-50/10">Order Pending</th>
                    <th className="p-4 border-b text-center text-purple-700 bg-purple-50/30 w-32">Refill Needed</th>
                    <th className="p-4 border-b text-center w-40">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-lg text-left">
                  {(viewMode === 'normal' ? plans : globalPlans).map(plan => {
                    const total = plan.totalQtyToMake;
                    const planned = plan.plannedQty || 0;
                    const dispatched = plan.dispatchedQty || 0;
                    const orderPending = Math.max(0, total - planned - dispatched);
                    const currentStock = plan.product?.stock?.warehouse || 0;
                    const targetStock = plan.product?.stockAtLeast || 0;
                    const healthStatus = plan.product?.status || 'UNKNOWN';
                    const refillNeeded = Math.max(0, targetStock - currentStock);
                    const totalSuggested = orderPending + refillNeeded;

                    return (
                      <tr key={plan._id} className={`hover:bg-slate-50 transition-colors ${plan.isGlobal ? 'bg-blue-50/10' : ''}`}>
                        <td className="p-4 align-top">
                          <div className="flex flex-col gap-2">
                            {plan.isGlobal ? (
                              <>
                                <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-md uppercase tracking-wide font-bold w-fit">BATCH ({plan.count})</span>
                                <div className="flex flex-wrap gap-1">
                                  {plan.aggregatedPlans.map(sub => (
                                    <span key={sub._id} className="text-md font-mono border border-slate-200 bg-white px-1.5 py-0.5 rounded text-slate-900 font-bold">#{sub.orderId?.orderId || 'N/A'}</span>
                                  ))}
                                </div>
                              </>
                            ) : (
                              <div className="flex items-center gap-2 group">
                                <span className="font-mono font-bold text-slate-600">#{plan.orderId?.orderId || 'N/A'}</span>
                                {deletingId === plan._id ? (
                                  <div className="flex items-center gap-1 animate-in zoom-in">
                                    <button onClick={() => deletePlan(plan._id)} className="text-md bg-red-600 text-white px-2 py-0.5 rounded font-bold">Delete?</button>
                                    <button onClick={() => setDeletingId(null)} className="text-md bg-slate-200 text-slate-600 px-2 py-0.5 rounded font-bold">No</button>
                                  </div>
                                ) : (
                                  <button onClick={() => setDeletingId(plan._id)} className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-all"><FiTrash2 size={14} /></button>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-4 align-top">
                          <div className="font-bold text-slate-800">{plan.product?.name}</div>
                          <div className="text-md text-slate-400 font-normal">{plan.product?.sku}</div>
                        </td>
                        <td className="p-4 align-top text-center bg-slate-50/30">
                          <span className={`px-2 py-1 rounded text-md font-black uppercase border ${getHealthColor(healthStatus)}`}>{healthStatus}</span>
                        </td>
                        <td className="p-4 align-top text-center bg-slate-50/30 font-bold text-slate-700">{currentStock}</td>
                        <td className="p-4 align-top text-right font-bold text-slate-400">{total}</td>
                        <td className="p-4 align-top text-right font-bold text-orange-600">{dispatched || "-"}</td>
                        <td className="p-4 align-top text-right font-black text-red-600 bg-red-50/10">{orderPending}</td>
                        <td className="p-4 align-top text-center bg-purple-50/10 font-bold text-purple-700">{refillNeeded > 0 ? `+${refillNeeded}` : 'OK'}</td>
                        <td className="p-4 align-top text-center">
                          {orderPending > 0 ? (
                            <button onClick={() => setSelectedPlan(plan)} className={`w-full px-3 py-2 text-white text-md font-black uppercase rounded-lg shadow-md transition-all ${plan.isGlobal ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-900 hover:bg-slate-800'}`}>
                              Plan {totalSuggested}
                            </button>
                          ) : <span className="text-emerald-600 font-bold text-xs">Completed</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {viewMode === 'purchaseRM' && (
              <>
                <div className="p-4 bg-orange-50/50 border-b border-orange-100 flex items-center gap-3">
                  <div className="relative flex-1 max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-400" size={14} />
                    <input
                      type="text"
                      placeholder="Search all raw materials..."
                      className="w-full pl-9 pr-4 py-2 bg-white border border-orange-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-orange-500 outline-none"
                      value={rmSearchQuery}
                      onChange={(e) => setRmSearchQuery(e.target.value)}
                    />
                  </div>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead className="bg-orange-50 text-orange-700 font-bold uppercase text-lg tracking-wider">
                    <tr>
                      <th className="p-4 border-b">Raw Material Name</th>
                      <th className="p-4 border-b text-center">Required (Aggregated)</th>
                      <th className="p-4 border-b text-center bg-orange-100/30">Stock + Open PO</th>
                      <th className="p-4 border-b text-center">Net Balance</th>
                      <th className="p-4 border-b text-right w-48">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-lg text-left">
                    {filteredRM.map((rm, idx) => {
                      const deficit = rm.netBalance < 0 ? Math.abs(rm.netBalance) : 10;
                      const syncUrl = `/procurement?itemId=${rm.id}&qty=${deficit}&type=RM&name=${encodeURIComponent(rm.name)}`;

                      return (
                        <tr key={idx} className="hover:bg-orange-50/20 transition-colors">
                          <td className="p-4 font-bold text-slate-800 uppercase tracking-tight">{rm.name}</td>
                          <td className={`p-4 text-center font-black ${rm.required > 0 ? 'text-orange-600' : 'text-slate-400'}`}>
                            {rm.required.toFixed(2)} {rm.unit}
                          </td>
                          <td className="p-4 text-center font-bold text-blue-600 bg-orange-50/10">{rm.stockPO.toFixed(2)} {rm.unit}</td>
                          <td className={`p-4 text-center font-black ${rm.netBalance < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                            {rm.netBalance.toFixed(2)} {rm.unit}
                          </td>
                          <td className="p-4 text-right">
                            <Link href={syncUrl} className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white text-md font-black uppercase rounded-lg shadow-lg hover:bg-orange-700 transition-all">
                              <FiShoppingCart /> Create PO
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </>
            )}

            {viewMode === 'purchaseFG' && (
              <table className="w-full text-left border-collapse">
                <thead className="bg-emerald-50 text-emerald-700 font-bold uppercase text-lg tracking-wider">
                  <tr>
                    <th className="p-4 border-b">Product Name / SKU</th>
                    <th className="p-4 border-b text-center">Required (Demand)</th>
                    <th className="p-4 border-b text-center bg-emerald-100/30">Stock + Open PO</th>
                    <th className="p-4 border-b text-center">Net Balance</th>
                    <th className="p-4 border-b text-right w-48">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-lg text-left">
                  {purchaseFGData.map((fg, idx) => {
                    const deficit = fg.netBalance < 0 ? Math.abs(fg.netBalance) : 10;
                    const syncUrl = `/procurement?itemId=${fg.id}&qty=${deficit}&type=FG&name=${encodeURIComponent(fg.name)}`;

                    return (
                      <tr key={idx} className="hover:bg-emerald-50/20 transition-colors">
                        <td className="p-4 text-left">
                          <p className="font-bold text-slate-800 uppercase tracking-tight">{fg.name}</p>
                          <p className="text-md text-slate-400 font-mono">{fg.sku}</p>
                        </td>
                        <td className={`p-4 text-center font-black ${fg.required > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {fg.required} Units
                        </td>
                        <td className="p-4 text-center font-bold text-blue-600 bg-emerald-50/10">{fg.stockPO} Units</td>
                        <td className={`p-4 text-center font-black ${fg.netBalance < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                          {fg.netBalance} Units
                        </td>
                        <td className="p-4 text-right">
                          <Link href={syncUrl} className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-md font-black uppercase rounded-lg shadow-lg hover:bg-emerald-700 transition-all">
                            <FiShoppingCart /> Create PO
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Manual Picker Modal - Unchanged */}
        {showManualPicker && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden border border-slate-200">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <div>
                  <h3 className="font-black text-lg text-slate-900 uppercase">{selectedManualProduct ? "Step 2: Enter Quantity" : "Step 1: Select Product"}</h3>
                  <p className="text-md text-slate-500 font-bold uppercase tracking-tighter text-left">producing for warehouse safety stock</p>
                </div>
                <button onClick={() => { setShowManualPicker(false); setSelectedManualProduct(null); }} className="p-2 hover:bg-slate-200 rounded-full text-slate-400"><FiX size={24} /></button>
              </div>
              {!selectedManualProduct ? (
                <>
                  <div className="p-6 border-b border-slate-100 bg-white sticky top-0">
                    <div className="relative">
                      <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input type="text" placeholder="Search product name or SKU..." className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all" value={manualSearchQuery} onChange={(e) => setManualSearchQuery(e.target.value)} autoFocus />
                    </div>
                  </div>
                  <div className="p-6 max-h-[45vh] overflow-y-auto space-y-2 custom-scrollbar">
                    {filteredManualProducts.map(p => (
                      <button key={p._id} onClick={() => setSelectedManualProduct(p)} className="w-full flex items-center justify-between p-4 rounded-2xl border border-slate-100 bg-white hover:border-blue-500 hover:shadow-lg transition-all group">
                        <div className="text-left"><p className="font-bold text-slate-800 group-hover:text-blue-700 uppercase tracking-tight">{p.name}</p><p className="text-md text-slate-600 font-mono tracking-tighter">{p.sku}</p></div>
                        <div className="text-right"><p className="text-md font-black text-slate-500">Warehouse: {p.stock?.warehouse || 0}</p><p className="text-md text-blue-600 font-black uppercase mt-1">Select →</p></div>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="p-10 space-y-8 animate-in zoom-in-95">
                  <button onClick={() => setSelectedManualProduct(null)} className="flex items-center gap-2 text-slate-800 hover:text-slate-600 text-md font-black uppercase transition-all"><FiArrowLeft /> Back to selection</button>
                  <div className="flex items-center gap-6 p-6 bg-blue-50 rounded-3xl border border-blue-100">
                    <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg"><FiBox size={32} /></div>
                    <div className="text-left"><p className="text-md font-black text-blue-600 uppercase tracking-widest">Selected Product</p><p className="font-bold text-slate-900 text-lg uppercase tracking-tight">{selectedManualProduct.name}</p><p className="text-lg font-mono text-slate-500">{selectedManualProduct.sku}</p></div>
                  </div>
                  <div className="space-y-3">
                    <label className="text-md font-black text-slate-800 uppercase tracking-widest block text-left">How many units to produce?</label>
                    <div className="relative"><input type="number" className="w-full p-6 bg-white border-2 border-slate-100 rounded-3xl font-black text-4xl text-blue-600 focus:border-blue-500 outline-none transition-all shadow-inner" value={manualQty} onChange={(e) => setManualQty(e.target.value)} autoFocus /><span className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-300 font-black text-xl uppercase tracking-tighter">Units</span></div>
                  </div>
                  <button onClick={handleInitiateManualPlan} className="w-full py-5 bg-slate-900 text-white font-black rounded-3xl shadow-2xl hover:bg-black transition-all flex items-center justify-center gap-3 active:scale-[0.98] uppercase tracking-widest">CONFIRM & START STRATEGY <FiArrowRight size={20} /></button>
                </div>
              )}
            </div>
          </div>
        )}

        {selectedPlan && (
          <StrategyModal
            plan={selectedPlan}
            onClose={() => setSelectedPlan(null)}
            onSuccess={() => {
              if (selectedPlan.isGlobal) {
                handleGlobalSuccess();
              } else {
                setSelectedPlan(null);
                setStatusMsg({ type: 'success', text: 'Strategy confirmed!' });
                fetchPlans();
              }
            }}
            isGlobal={selectedPlan.isGlobal}
            aggregatedPlans={selectedPlan.aggregatedPlans}
          />
        )}
      </div>
    </AuthGuard>
  );
}