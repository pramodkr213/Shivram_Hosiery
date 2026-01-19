"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FiLogOut, FiChevronDown, FiChevronRight, FiShield, FiAlertTriangle
} from "react-icons/fi"; 
import { SYSTEM_MODULES } from "@/utils/navigationConfig";
import api from "@/utils/api"; 

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState({});

  useEffect(() => {
    const checkUserStatus = async () => {
      const stored = localStorage.getItem("userInfo");
      if (!stored) return;

      const localUser = JSON.parse(stored);
      if (!user) setUser(localUser);

      try {
        const { data: freshUser } = await api.get("/auth/me");
        
        const roleChanged = freshUser.role !== localUser.role;
        const permsChanged = JSON.stringify(freshUser.permissions) !== JSON.stringify(localUser.permissions);

        if (roleChanged || permsChanged) {
             alert("⚠️ Permissions Updated. Please log in again.");
             localStorage.removeItem("userInfo");
             localStorage.removeItem("token");
             router.push("/login");
        }
      } catch (error) {
        if (error.response?.status === 401) {
            localStorage.removeItem("userInfo");
            localStorage.removeItem("token");
            router.push("/login");
        }
      }
    };
    checkUserStatus();
  }, [pathname]);

  const hasAccess = (item) => {
    if (!user) return false;
    if (user.role === 'Admin') return true; 

    const itemKey = item.key || (item.href === '/' ? 'dashboard' : item.href.replace(/^\/|\/$/g, '').replace(/\//g, '_'));
    const userPerms = Array.isArray(user.permissions) ? user.permissions : [];
    return userPerms.includes(itemKey) || userPerms.includes('all');
  };

  const handleLogout = () => {
    if (confirm("Are you sure you want to logout?")) {
      localStorage.removeItem("userInfo");
      localStorage.removeItem("token");
      router.push("/login");
    }
  };

  const toggleGroup = (groupName) => {
    setExpandedGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  const isActive = (href) => {
    if (pathname === href) return true;
    if (href !== '/' && pathname.startsWith(`${href}/`)) return true;
    return false;
  };

  if (pathname === "/login" || pathname === "/register") return null;

  return (
    <div className="w-72 bg-slate-900 flex flex-col h-screen fixed left-0 top-0 z-50 transition-all duration-300 shadow-2xl print:hidden">
      
      {/* 🟢 BRAND HEADER: Lighter and Larger */}
      <div className="h-24 flex items-center px-8 border-b border-slate-800/50">
        
        <div className="flex flex-col">
          <h1 className="text-lg font-black text-white uppercase tracking-[0.1em] leading-tight">
            Shivram <span className="text-indigo-300">Hosiery</span>
          </h1>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">Factory OS</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-8 space-y-3 px-5 custom-scrollbar">
        
        {/* 1. DYNAMIC MODULES */}
        {SYSTEM_MODULES.map((item, index) => {
          if (item.groupName) {
            const childItemsWithAccess = item.items.filter(sub => hasAccess(sub));
            if (childItemsWithAccess.length === 0) return null;
            
            const isOpen = expandedGroups[item.groupName];
            const isGroupActive = childItemsWithAccess.some(sub => isActive(sub.href));

            return (
              <div key={`group-${index}`} className="mb-4">
                <button 
                  onClick={() => toggleGroup(item.groupName)} 
                  className={`w-full flex items-center justify-between px-4 py-4 text-xs font-black uppercase tracking-widest rounded-2xl transition-all duration-200 
                  ${isGroupActive ? 'text-indigo-300 bg-slate-800' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}
                >
                  <div className="flex items-center">
                    <item.icon className={`w-5 h-5 mr-4 ${isGroupActive ? 'text-indigo-400' : 'text-slate-500'}`} />
                    <span>{item.groupName}</span>
                  </div>
                  {isOpen ? <FiChevronDown size={18} /> : <FiChevronRight size={18} />}
                </button>
                
                {isOpen && (
                  <div className="mt-3 ml-6 space-y-2 border-l-2 border-slate-800 pl-5 animate-in slide-in-from-left-2">
                    {childItemsWithAccess.map((subItem, subIndex) => (
                      <Link 
                      key={`sub-${subIndex}`} 
                      href={subItem.href}
                      target={subItem.target || "_self"} // 🎯 This enables new tab support
                      rel={subItem.target === "_blank" ? "noopener noreferrer" : undefined}
                      className={`block px-5 py-3 text-sm font-bold rounded-xl transition-all duration-200 
                      ${isActive(subItem.href) ? "bg-indigo-600 text-white shadow-xl shadow-indigo-900/40" : "text-slate-400 hover:text-white hover:bg-slate-800"}`}
                    >
                       {subItem.name}
                    </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          
          if (!hasAccess(item)) return null; 
          
          return (
            <Link 
  key={`standalone-${index}`} 
  href={item.href}
  target={item.target || "_self"} // 🎯 This enables new tab support
  rel={item.target === "_blank" ? "noopener noreferrer" : undefined}
  className={`flex items-center px-5 py-4 text-xs font-black uppercase tracking-widest rounded-2xl transition-all duration-200 group mb-2 
  ${isActive(item.href) ? "bg-indigo-600 text-white shadow-xl shadow-indigo-900/40" : "text-slate-400 hover:text-white hover:bg-slate-800"}`}
>
  <item.icon className={`w-5 h-5 mr-4 ${isActive(item.href) ? "text-white" : "text-slate-500 group-hover:text-slate-300"}`} />
  {item.name}
</Link>
          );
        })}

        {/* 🟢 ADMIN SECTION: Lighter Text and Larger Icons */}
        {user?.role === "Admin" && (
            <div className="pt-8 mt-6 border-t border-slate-800/80">
                <p className="px-5 mb-4 text-[10px] font-black text-slate-500 uppercase tracking-[0.25em]">Administration</p>
                
                <Link
                    href="/qc-review" 
                    className={`flex items-center px-5 py-4 text-xs font-black uppercase tracking-widest rounded-2xl transition-all duration-200 group mb-2
                    ${isActive('/qc-review') ? "bg-rose-600 text-white shadow-xl shadow-rose-900/40" : "text-rose-400/80 hover:bg-rose-900/30 hover:text-rose-400"}`}
                >
                    <FiAlertTriangle className={`w-5 h-5 mr-4 ${isActive('/qc-review') ? "text-white" : "text-rose-500/70"}`} />
                    QC Review Hub
                </Link>

                <Link
                    href="/settings"
                    className={`flex items-center px-5 py-4 text-xs font-black uppercase tracking-widest rounded-2xl transition-all duration-200 group
                    ${isActive('/settings') ? "bg-slate-700 text-white shadow-lg" : "text-slate-400 hover:text-white hover:bg-slate-800"}`}
                >
                    <FiShield className={`w-5 h-5 mr-4 ${isActive('/settings') ? "text-white" : "text-slate-500 group-hover:text-slate-300"}`} />
                    System Controls
                </Link>
            </div>
        )}

      </nav>

      {/* 🟢 FOOTER: High-Visibility Profile Card */}
      <div className="p-5 bg-slate-950/50 border-t border-slate-800/50">
        <div className="flex items-center gap-4 bg-slate-800/60 p-4 rounded-3xl border border-slate-700/50">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500 flex items-center justify-center text-white font-black text-lg shadow-inner">
            {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-white truncate uppercase tracking-tight">{user?.name || "Unknown"}</p>
            <p className="text-[10px] text-indigo-300 font-bold truncate uppercase tracking-tighter">{user?.role || "Staff"}</p>
          </div>
          <button 
            onClick={handleLogout} 
            className="text-slate-400 hover:text-rose-400 transition-colors p-2 hover:bg-rose-500/10 rounded-xl" 
            title="Secure Logout"
          >
            <FiLogOut size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}