"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
    FiSave, FiUser, FiLock, FiShield, FiX, FiCheck, FiGrid, FiPlus, FiTrash2, FiEdit3, FiUsers, FiInfo
} from "react-icons/fi";
import api from "@/utils/api";
import { SYSTEM_MODULES } from "@/utils/navigationConfig";
import AuthGuard from '@/components/AuthGuard';

export default function SettingsPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState("permissions");
    const [loading, setLoading] = useState(false);

    // --- COMPANY STATE ---
    const [company, setCompany] = useState({
        name: "Shivram Hosiery",
        address: "123, Industrial Area, Ludhiana",
        taxId: "GSTIN123456789",
        phone: "+91 98765 43210",
    });

    // --- USERS STATE ---
    const [users, setUsers] = useState([]);
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingUserId, setEditingUserId] = useState(null);
    const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "Manager" });

    // --- ROLES STATE ---
    const [roles, setRoles] = useState([]);
    const [selectedRole, setSelectedRole] = useState(null);
    const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
    const [newRoleName, setNewRoleName] = useState("");

    useEffect(() => {
        fetchUsers();
        fetchRoles();
    }, []);

    const fetchUsers = async () => {
        try {
            const res = await api.get("/auth/users");
            setUsers(res.data);
        } catch (e) { console.error(e); }
    };

    const fetchRoles = async () => {
        try {
            const res = await api.get("/roles");
            setRoles(res.data);
            if (res.data.length > 0 && !selectedRole) {
                setSelectedRole(res.data[0]);
            }
        } catch (e) { console.error(e); }
    };

    const createRole = async () => {
        if (!newRoleName.trim()) return;
        try {
            const res = await api.post("/roles", { name: newRoleName });
            setRoles([...roles, res.data]);
            setSelectedRole(res.data);
            setIsRoleModalOpen(false);
            setNewRoleName("");
        } catch (e) { alert("Error creating role: " + e.response?.data?.msg); }
    };

    const deleteRole = async (roleId) => {
        if (!confirm("Delete this role?")) return;
        try {
            await api.delete(`/roles/${roleId}`);
            const updated = roles.filter(r => r._id !== roleId);
            setRoles(updated);
            setSelectedRole(updated[0] || null);
        } catch (e) { alert("Error deleting role: " + e.response?.data?.msg); }
    };

    const togglePermission = (moduleKey) => {
        if (!selectedRole || selectedRole.name === "Admin") return;

        const currentPerms = selectedRole.permissions || [];
        let newPerms = [];

        if (currentPerms.includes(moduleKey)) {
            newPerms = currentPerms.filter((p) => p !== moduleKey);
        } else {
            newPerms = [...currentPerms, moduleKey];
        }

        const updatedRole = { ...selectedRole, permissions: newPerms };
        setSelectedRole(updatedRole);
        setRoles(roles.map((r) => (r._id === selectedRole._id ? updatedRole : r)));
    };

    const saveSettings = async () => {
        setLoading(true);
        try {
            if (selectedRole && selectedRole.name !== "Admin") {
                await api.put(`/roles/${selectedRole._id}`, {
                    permissions: selectedRole.permissions
                });
            }
            alert("✅ Permissions Saved Successfully!");
        } catch (error) {
            alert("Error Saving: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveUser = async () => {
        if (!newUser.name || !newUser.email) return alert("Fields required");
        const roleTemplate = roles.find(r => r.name === newUser.role);
        const assignedPermissions = roleTemplate ? roleTemplate.permissions : [];

        const payload = {
            name: newUser.name,
            email: newUser.email,
            role: newUser.role,
            permissions: assignedPermissions
        };

        if (newUser.password && newUser.password.trim() !== "") {
            payload.password = newUser.password;
        }

        try {
            if (isEditMode) {
                await api.put(`/auth/users/${editingUserId}`, payload);
                alert("User Updated!");
            } else {
                if (!payload.password) return alert("Password is required for new users");
                await api.post("/auth/register", payload);
                alert("User Created!");
            }
            fetchUsers();
            setIsUserModalOpen(false);
            setNewUser({ name: "", email: "", password: "", role: "Manager" });
        } catch (e) {
            alert(e.response?.data?.msg || "Error updating user");
        }
    };

    const deleteUser = async (id) => {
        if (!confirm("Delete user?")) return;
        try { await api.delete(`/auth/users/${id}`); fetchUsers(); } catch (e) { alert(e.message); }
    };

    const startEditUser = (u) => {
        setNewUser({ name: u.name, email: u.email, password: "", role: u.role });
        setEditingUserId(u._id); setIsEditMode(true); setIsUserModalOpen(true);
    };

    return (
        <AuthGuard requiredPermission="all">
            <div className="p-6 max-w-6xl mx-auto animate-in fade-in pb-20">

                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-extrabold text-slate-900">System Settings</h1>
                        <p className="text-slate-600 mt-1 font-bold">Global configuration and access control.</p>
                    </div>
                    {activeTab === 'permissions' && (
                        <button onClick={saveSettings} disabled={loading} className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-lg hover:bg-black text-white font-bold rounded-xl shadow-lg transition-all active:scale-95">
                            {loading ? 'Saving...' : <><FiSave /> Save Changes</>}
                        </button>
                    )}
                </div>

                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit mb-8 shadow-inner">
                    <button onClick={() => setActiveTab('profile')} className={`px-5 py-2 rounded-lg text-lg font-bold transition-all ${activeTab === 'profile' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Company Profile</button>
                    <button onClick={() => setActiveTab('users')} className={`px-5 py-2 rounded-lg text-lg font-bold transition-all ${activeTab === 'users' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>User Management</button>
                    <button onClick={() => setActiveTab('permissions')} className={`px-5 py-2 rounded-lg text-lg font-bold transition-all ${activeTab === 'permissions' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Role Permissions</button>
                </div>

                {activeTab === 'profile' && <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400 font-bold italic">Company Settings Profile Data Placeholder</div>}

                {/* USERS TAB */}
                {activeTab === 'users' && (
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2"><FiUsers className="text-blue-500 text-xl" /> System Users</h3>
                            <button onClick={() => { setIsUserModalOpen(true); setIsEditMode(false); }} className="px-4 py-2 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 text-xl flex items-center gap-2 shadow-lg shadow-blue-100 transition-all"><FiPlus /> Add New User</button>
                        </div>
                        <table className="w-full text-left text-lg">
                            <thead className="bg-slate-50 text-slate-800 font-black uppercase text-xl tracking-widest border-b">
                                <tr><th className="p-4">Name & Email</th><th className="p-4">Role</th><th className="p-4 text-right">Actions</th></tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {users.map(u => (
                                    <tr key={u._id} className="hover:bg-slate-50 transition-colors">
                                        <td className="p-4">
                                            <p className="font-black text-slate-800 text-xl">{u.name}</p>
                                            <p className="text-md text-slate-600 font-bold uppercase ">{u.email}</p>
                                        </td>
                                        <td className="p-4"><span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-md font-black uppercase border border-slate-200">{u.role}</span></td>
                                        <td className="p-4 text-right">
                                            <div className="flex justify-end gap-3">
                                                <button onClick={() => startEditUser(u)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"><FiEdit3 /></button>
                                                {u.role !== 'Admin' && <button onClick={() => deleteUser(u._id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors"><FiTrash2 /></button>}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* ROLES & PERMISSIONS TAB */}
                {activeTab === 'permissions' && selectedRole && (
                    <div className="grid grid-cols-12 gap-8">
                        <div className="col-span-3 space-y-3">
                            <div className="flex justify-between items-center mb-2 px-1">
                                <h3 className="text-lg font-black text-slate-600 uppercase tracking-widest ">Roles</h3>
                                <button onClick={() => setIsRoleModalOpen(true)} className="text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg transition-colors"><FiPlus size={18} /></button>
                            </div>
                            {roles.map(role => (
                                <div key={role._id} className="group relative">
                                    <button
                                        onClick={() => setSelectedRole(role)}
                                        className={`w-full flex items-center justify-between p-4 rounded-2xl border text-left transition-all ${selectedRole._id === role._id
                                            ? 'bg-slate-900 border-slate-900 text-white font-bold shadow-xl translate-x-1'
                                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            {selectedRole._id === role._id ? <FiCheck size={14} className="text-emerald-400" /> : <FiShield size={14} className="opacity-40" />}
                                            <span className="text-lg font-bold tracking-tight">{role.name}</span>
                                        </div>
                                    </button>
                                    {!role.isSystem && role.name !== 'Admin' && (
                                        <button onClick={(e) => { e.stopPropagation(); deleteRole(role._id); }} className="absolute -right-2 top-4 bg-white border shadow-sm p-1.5 rounded-full text-slate-300 hover:text-red-500 hidden group-hover:block transition-all"><FiTrash2 size={12} /></button>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="col-span-9 bg-white p-8 rounded-3xl border border-slate-200 shadow-sm min-h-[600px]">
                            <div className="flex justify-between items-center mb-8 border-b border-slate-100 pb-6">
                                <div>
                                    <h2 className="text-2xl font-black text-slate-800">Access Control</h2>
                                    <p className="text-md font-black text-slate-600 uppercase mt-1 tracking-widest">Selected Role: {selectedRole.name}</p>
                                </div>
                                {selectedRole.name === 'Admin' && (
                                    <span className="bg-amber-100 text-amber-700 px-4 py-1.5 rounded-full text-md font-black flex items-center gap-2 uppercase tracking-widest border border-amber-200 animate-pulse">
                                        <FiLock /> Full Access
                                    </span>
                                )}
                            </div>

                            <div className="space-y-6">
                                {SYSTEM_MODULES.map((mod, idx) => {
                                    // 🟢 Group/Standalone Key Logic
                                    const groupKey = mod.key || (mod.href ? mod.href.replace('/', '') : mod.groupName?.toLowerCase());
                                    const isGroupEnabled = selectedRole.permissions.includes('all') || selectedRole.permissions.includes(groupKey);

                                    return (
                                        <div key={idx} className={`rounded-3xl border transition-all ${isGroupEnabled ? 'border-blue-100 bg-blue-50/30' : 'border-slate-100 bg-slate-50/50 opacity-60'}`}>
                                            <div className="p-5 flex items-center justify-between border-b border-white/50">
                                                <div className="flex items-center gap-3">
                                                    <div className={`p-2.5 rounded-xl ${isGroupEnabled ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-400'}`}>
                                                        <mod.icon size={20} />
                                                    </div>
                                                    <div>
                                                        <span className="font-black text-slate-800 uppercase text-md tracking-wider">{mod.groupName || mod.name}</span>
                                                        <p className="text-xs text-slate-600 font-black uppercase mt-0.5">Key: {groupKey}</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => togglePermission(groupKey)}
                                                    disabled={selectedRole.name === 'Admin'}
                                                    className={`w-12 h-7 rounded-full p-1 transition-all ${isGroupEnabled ? 'bg-blue-600 shadow-lg shadow-blue-100' : 'bg-slate-300'}`}
                                                >
                                                    <div className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${isGroupEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                                                </button>
                                            </div>

                                            {mod.items && (
                                                <div className="p-5 grid grid-cols-2 gap-4">
                                                    {mod.items.map((subItem) => {
                                                        // 🟢 Item Key Mapping
                                                        const subPermKey = subItem.key || subItem.href.replace('/', '').replace('/', '_');
                                                        const isSubEnabled = isGroupEnabled || selectedRole.permissions.includes(subPermKey);

                                                        return (
                                                            <div key={subItem.name} className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all ${isSubEnabled ? 'bg-white border-blue-100 shadow-sm' : 'bg-slate-100/30 border-transparent'}`}>
                                                                <div className="flex items-center gap-2">
                                                                    <subItem.icon size={14} className={isSubEnabled ? 'text-blue-500' : 'text-slate-400'} />
                                                                    <span className={`text-md font-black uppercase tracking-tight ${isSubEnabled ? 'text-slate-800' : 'text-slate-400'}`}>{subItem.name}</span>
                                                                </div>
                                                                <button
                                                                    onClick={() => togglePermission(subPermKey)}
                                                                    disabled={selectedRole.name === 'Admin' || isGroupEnabled}
                                                                    className={`w-8 h-5 rounded-full p-0.5 transition-colors ${isSubEnabled ? 'bg-emerald-500' : 'bg-slate-200'}`}
                                                                >
                                                                    <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${isSubEnabled ? 'translate-x-3' : 'translate-x-0'}`} />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* MODALS */}
                {isUserModalOpen && (
                    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm animate-in fade-in">
                        <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md border border-slate-100">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">{isEditMode ? 'Edit Profile' : 'Add New User'}</h3>
                                <button onClick={() => setIsUserModalOpen(false)} className="text-slate-300 hover:text-slate-600 transition-colors"><FiX size={24} /></button>
                            </div>
                            <div className="space-y-4">
                                <div className="relative">
                                    <FiUser className="absolute left-4 top-4 text-slate-300" />
                                    <input type="text" placeholder="Full Name" className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-lg outline-none focus:ring-4 focus:ring-blue-50 transition-all" value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} />
                                </div>
                                <div className="relative">
                                    <FiGrid className="absolute left-4 top-4 text-slate-300" />
                                    <input type="email" placeholder="Email Address" className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-lg outline-none focus:ring-4 focus:ring-blue-50 transition-all" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} />
                                </div>
                                <div className="relative">
                                    <FiLock className="absolute left-4 top-4 text-slate-300" />
                                    <input type="password" placeholder={isEditMode ? "Change Password (Optional)" : "Password"} className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-lg outline-none focus:ring-4 focus:ring-blue-50 transition-all" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} />
                                </div>
                                <div className="relative">
                                    <FiShield className="absolute left-4 top-4 text-slate-300" />
                                    <select className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-lg outline-none focus:ring-4 focus:ring-blue-50 appearance-none transition-all" value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })}>
                                        {roles.map(r => <option key={r._id} value={r.name}>{r.name}</option>)}
                                    </select>
                                </div>
                            </div>
                            <button onClick={handleSaveUser} className="w-full mt-8 py-4 bg-slate-900 text-white font-black uppercase text-xs tracking-widest rounded-2xl hover:bg-black shadow-xl shadow-slate-200 transition-all active:scale-95">
                                {isEditMode ? 'Update User Access' : 'Create Account'}
                            </button>
                        </div>
                    </div>
                )}

                {isRoleModalOpen && (
                    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm animate-in fade-in">
                        <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md border border-slate-100">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Create Role</h3>
                                <button onClick={() => setIsRoleModalOpen(false)} className="text-slate-300 hover:text-slate-600 transition-colors"><FiX size={24} /></button>
                            </div>
                            <input type="text" placeholder="Role Designation (e.g. Supervisor)" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-lg outline-none focus:ring-4 focus:ring-blue-50 transition-all mb-6" value={newRoleName} onChange={e => setNewRoleName(e.target.value)} />
                            <button onClick={createRole} className="w-full py-4 bg-blue-600 text-white font-black uppercase text-xs tracking-widest rounded-2xl hover:bg-blue-700 shadow-xl shadow-blue-100 transition-all active:scale-95">
                                Initialize Role
                            </button>
                        </div>
                    </div>
                )}

            </div>
        </AuthGuard>
    );
}