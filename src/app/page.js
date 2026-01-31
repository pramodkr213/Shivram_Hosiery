"use client";
import { useState, useEffect } from "react";
import axios from "axios";
import api from '@/utils/api';
import Link from "next/link";
import AuthGuard from '@/components/AuthGuard';
import {
  FiGrid,
  FiActivity,
  FiBox,
  FiArrowUp,
  FiArrowDown,
  FiRefreshCw,
  FiAlertTriangle,
  FiDollarSign,
  FiLayers,
  FiPlusCircle,
  FiFileText,
} from "react-icons/fi";
import { FaRupeeSign } from "react-icons/fa";

// StatCard Component (Updated with standard text sizes)
const StatCard = ({
  title,
  value,
  icon: Icon,
  color,
  trend,
  trendDirection,
  isLoading,
}) => (
  <div className="bg-white p-6 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100 flex flex-col justify-between h-full transition-all hover:shadow-lg relative overflow-hidden group">
    <div
      className={`absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-5 transition-transform group-hover:scale-150 ${color.bg}`}
    />
    <div className="flex justify-between items-start mb-4">
      <div
        className={`w-12 h-12 rounded-xl ${color.bg} ${color.text} flex items-center justify-center text-lg shadow-sm`}
      >
        <Icon />
      </div>
      {!isLoading && trend && (
        <div
          className={`flex items-center text-sm font-semibold px-2 py-1 rounded-full ${trendDirection === "up"
            ? "bg-emerald-50 text-emerald-700 font-semibold"
            : "bg-red-50 text-red-700 font-semibold"
            }`}
        >
          {trendDirection === "up" ? (
            <FiArrowUp className="mr-1" />
          ) : (
            <FiArrowDown className="mr-1" />
          )}
          {trend}
        </div>
      )}
    </div>
    <div>
      <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-2">
        {title}
      </p>
      {isLoading ? (
        <div className="h-10 w-24 bg-slate-100 rounded animate-pulse" />
      ) : (
        <p className="text-2xl font-bold text-slate-900">{value}</p>
      )}
    </div>
  </div>
);

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    metrics: {
      pendingOrders: 0,
      activeJobs: 0,
      inventoryValue: 0,
      lowStockCount: 0,
      totalRevenue: 0,
    },
    lowStockMaterials: [],
    recentActivity: [],
  });

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await api.get("/dashboard/stats");
      setData(res.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <AuthGuard requiredPermission="dashboard">
      <div className="space-y-8 ml-6 animate-in fade-in duration-500">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              Executive Dashboard
            </h1>
            <p className="text-slate-900 mt-2 text-lg font-medium">
              Real-time overview of your factory operations.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchStats}
              className="p-2 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-full transition-all font-semibold"
            >
              <FiRefreshCw
                className={`${loading ? "animate-spin" : ""}`}
                size={20}
              />
            </button>
            <span className="px-3 py-1.5 bg-emerald-50 text-emerald-800 rounded-full text-lg font-semibold border border-emerald-200 flex items-center gap-2 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
              System Live
            </span>
          </div>
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-black">
          {/* 1. Revenue */}
          <StatCard
            title="Total Revenue"
            value={`₹${data.metrics.totalRevenue?.toLocaleString()}`}
            trend="Invoiced"
            trendDirection="up"
            icon={FaRupeeSign}
            color={{ bg: "bg-emerald-600", text: "text-white" }}
            isLoading={loading}
          />

          {/* 2. Pending Orders */}
          <StatCard
            title="Pending Orders"
            value={data.metrics.pendingOrders}
            trend="Needs Action"
            trendDirection={data.metrics.pendingOrders > 5 ? "up" : "down"}
            icon={FiGrid}
            color={{ bg: "bg-blue-600", text: "text-white" }}
            isLoading={loading}
          />

          {/* 3. Active Jobs */}
          <StatCard
            title="Active Jobs (WIP)"
            value={data.metrics.activeJobs}
            trend="Shop Floor"
            trendDirection="up"
            icon={FiLayers}
            color={{ bg: "bg-purple-600", text: "text-white" }}
            isLoading={loading}
          />

          {/* 4. Inventory Value */}
          <StatCard
            title="Inventory Value"
            value={`₹${data.metrics.inventoryValue?.toLocaleString()}`}
            trend="Assets"
            trendDirection="up"
            icon={FiBox}
            color={{ bg: "bg-amber-500", text: "text-white" }}
            isLoading={loading}
          />
        </div>

        {/* Bottom Section: Activity & Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Low Stock List */}
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 mb-6 flex items-center gap-2">
              <FiAlertTriangle className="text-red-600 w-5 h-5" /> Materials Running Low
            </h3>
            <div className="space-y-4">
              {loading ? (
                <p className="text-slate-800 text-lg font-medium">Checking stock...</p>
              ) : data.lowStockMaterials.length === 0 ? (
                <div className="p-6 bg-emerald-50 text-emerald-800 rounded-xl text-xl font-bold flex items-center gap-2 border-2 border-emerald-100">
                  <FiBox className="w-4 h-4" /> All materials are well stocked.
                </div>
              ) : (
                data.lowStockMaterials.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center p-4 bg-red-50 rounded-xl border-2 border-red-100"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse"></div>
                      <span className="font-semibold text-slate-900 text-lg">
                        {item.name}
                      </span>
                    </div>
                    <span className="text-lg font-semibold text-red-700 bg-white px-3 py-1.5 rounded-lg border border-red-200 shadow-md">
                      {item.current} {item.unit} LEFT
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg">
            <h3 className="text-xl font-bold text-black mb-6 flex items-center gap-2">
              <FiActivity className="text-blue-600 w-5 h-5" />
              Recent Activity
            </h3>

            <div className="relative border-l-3 border-slate-200 ml-4 space-y-6">
              {loading ? (
                <p className="pl-8 text-lg font-bold text-black">
                  Loading feed...
                </p>
              ) : (
                data.recentActivity.map((act, idx) => (
                  <div key={idx} className="relative pl-10">
                    <span className="absolute -left-5 top-2 h-4 w-4 rounded-full border-2 border-white bg-blue-600 ring-4 ring-blue-50 shadow-sm"></span>

                    <p className="text-lg font-bold text-black uppercase tracking-wide mb-1">
                      {act.time}
                    </p>

                    <h4 className="text-lg font-bold text-black">
                      {act.action}
                    </h4>

                    <p className="text-lg font-semibold text-black mt-1">
                      {act.desc}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
