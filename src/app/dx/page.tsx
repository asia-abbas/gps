'use client';

import React, { useState } from 'react';
import { trpc } from '../_trpc/client';
import {
  ShieldCheck,
  CheckCircle2,
  LogOut,
  FolderSync,
  RefreshCw,
  Users
} from 'lucide-react';

export default function DXDashboard() {
  const [activeTab, setActiveTab] = useState<'PENDING' | 'LOGS' | 'USERS'>('PENDING');
  const [rejectingSwapId, setRejectingSwapId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // User Management State
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<'TECHNICIAN' | 'ADMIN' | 'DX'>('TECHNICIAN');
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  const { data: pendingSwaps, isLoading, refetch } = trpc.dx.getPendingSwaps.useQuery(undefined, {
    enabled: activeTab === 'PENDING',
  });
  
  const { data: auditLogs, isLoading: loadingLogs } = trpc.dx.getAuditLogs.useQuery(undefined, {
    enabled: activeTab === 'LOGS',
  });
  
  const { data: users, refetch: refetchUsers } = trpc.dx.getUsers.useQuery(undefined, {
    enabled: activeTab === 'USERS',
  });

  const approveMutation = trpc.dx.confirmSwap.useMutation();
  const rejectMutation = trpc.dx.rejectSwap.useMutation();
  const createUserMutation = trpc.dx.createUser.useMutation();
  const logoutMutation = trpc.auth.logout.useMutation();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    window.location.href = '/';
  };

  const handleApprove = async (requestId: string) => {
    
    await approveMutation.mutateAsync({ requestId });
    refetch();
  };

  const handleReject = async (requestId: string, reason: string) => {
    if (!reason.trim()) {
      alert("Please provide a rejection reason.");
      return;
    }
    
    await rejectMutation.mutateAsync({ requestId, reason });
    setRejectingSwapId(null);
    setRejectReason('');
    refetch();
  };

  const handleCreateUser = async () => {
    if (!newUsername || !newPassword) return;
    try {
      await createUserMutation.mutateAsync({
        username: newUsername,
        password: newPassword,
        role: newUserRole,
      });
      setNewUsername('');
      setNewPassword('');
      setIsCreatingUser(false);
      refetchUsers();
    } catch (err: any) {
      alert(err.message || 'Failed to create user');
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 font-sans p-6">
      {/* Reject Reason Modal */}
      {rejectingSwapId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold mb-4 text-white">Reject Swap Request</h2>
            <p className="text-slate-400 text-sm mb-4">Provide a reason for rejecting this swap. It will be sent back to the Admin.</p>
            <textarea
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-white mb-4 h-32 focus:outline-none focus:border-red-500"
              placeholder="e.g., IMEI is not active on network."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setRejectingSwapId(null)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg font-semibold hover:bg-slate-700 transition">Cancel</button>
              <button onClick={() => handleReject(rejectingSwapId, rejectReason)} className="px-6 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-500 transition shadow-lg shadow-red-500/20">Submit Rejection</button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation */}
      <div className="max-w-6xl mx-auto flex justify-between items-center bg-slate-900/60 backdrop-blur-md px-6 py-4 rounded-2xl border border-red-900/50 shadow-xl mb-8">
        <div className="flex items-center gap-3">
          <FolderSync className="w-7 h-7 text-red-500" />
          <span className="font-bold text-xl tracking-wider">SwapTrack DX</span>
        </div>
        <div className="flex gap-4 items-center">
          <span className="text-[10px] bg-red-900/30 border border-red-800/50 text-red-400 font-mono py-1 px-3 rounded-full uppercase tracking-wider">
            Final Approval Engine
          </span>
          <button onClick={handleLogout} className="text-slate-400 hover:text-slate-200 transition p-1">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setActiveTab('PENDING')}
              className={`flex items-center gap-2 text-xl font-bold pb-2 border-b-2 transition ${activeTab === 'PENDING' ? 'border-red-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              <ShieldCheck className={`w-6 h-6 ${activeTab === 'PENDING' ? 'text-red-500' : ''}`} />
              Pending DX Execution
            </button>
            <button 
              onClick={() => setActiveTab('LOGS')}
              className={`flex items-center gap-2 text-xl font-bold pb-2 border-b-2 transition ${activeTab === 'LOGS' ? 'border-red-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              System Logs
            </button>
            <button 
              onClick={() => setActiveTab('USERS')}
              className={`flex items-center gap-2 text-xl font-bold pb-2 border-b-2 transition ${activeTab === 'USERS' ? 'border-red-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
            >
              User Management
            </button>
          </div>
          <button onClick={() => refetch()} className="p-2 text-slate-400 hover:text-white transition">
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-900/80 rounded-2xl border border-red-900/30 shadow-xl overflow-hidden min-h-[500px]">
          <div className="p-4 overflow-auto">
            {activeTab === 'PENDING' && (
              isLoading ? (
              <div className="flex justify-center items-center h-40">
                <RefreshCw className="w-8 h-8 text-slate-600 animate-spin" />
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-800">
                    <th className="pb-3 font-semibold px-4">Old VIN</th>
                    <th className="pb-3 font-semibold px-4">New VIN</th>
                    <th className="pb-3 font-semibold px-4">Vehicles & Drivers</th>
                    <th className="pb-3 font-semibold px-4">IMEI</th>
                    <th className="pb-3 font-semibold px-4">Admin Approved</th>
                    <th className="pb-3 font-semibold px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingSwaps?.map((swap: any) => (
                    <tr key={swap.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="py-4 px-4 font-mono text-blue-400 text-sm">{swap.oldVin}</td>
                      <td className="py-4 px-4 font-mono text-red-400 text-sm">{swap.newVin}</td>
                      <td className="py-4 px-4">
                        <div className="text-[10px] text-slate-400 mb-1">
                          <span className="text-blue-400">Old:</span> {swap.oldVehicleModel || 'N/A'} ({swap.oldDriverName || 'N/A'})
                        </div>
                        <div className="text-[10px] text-slate-400">
                          <span className="text-red-400">New:</span> {swap.newVehicleModel || 'N/A'} ({swap.newDriverName || 'N/A'})
                        </div>
                      </td>
                      <td className="py-4 px-4 font-mono text-amber-400 text-sm">{swap.imei}</td>
                      <td className="py-4 px-4 text-slate-400 text-xs">{swap.adminApprovedAt ? new Date(swap.adminApprovedAt).toLocaleString() : 'Unknown'}</td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setRejectingSwapId(swap.id)}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white px-4 py-2 rounded-lg text-xs font-semibold transition"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleApprove(swap.id)}
                            className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg text-xs font-bold transition shadow-lg shadow-red-500/20 flex items-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Finalize
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {(!pendingSwaps || pendingSwaps.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-16 text-center">
                        <ShieldCheck className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                        <p className="text-slate-500 font-medium">No swaps waiting for DX execution.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )
          )}
            {activeTab === 'LOGS' && (
                <div className="p-4">
                  {loadingLogs ? (
                    <div className="flex justify-center items-center h-40">
                      <RefreshCw className="w-8 h-8 text-slate-600 animate-spin" />
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-800">
                          <th className="pb-3 font-semibold px-4">Timestamp</th>
                          <th className="pb-3 font-semibold px-4">Action</th>
                          <th className="pb-3 font-semibold px-4">Actor</th>
                          <th className="pb-3 font-semibold px-4">Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs?.map((log) => (
                          <tr key={log.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                            <td className="py-3 px-4 text-xs text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                            <td className="py-3 px-4">
                              <span className="bg-slate-800 text-slate-300 px-2 py-1 rounded text-[10px] font-bold tracking-wider uppercase">
                                {log.action}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-sm font-mono text-red-400">{log.actor || 'SYSTEM'}</td>
                            <td className="py-3 px-4 text-sm text-slate-300">{log.details}</td>
                          </tr>
                        ))}
                        {(!auditLogs || auditLogs.length === 0) && (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-500">No logs found.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
            )}
            {activeTab === 'USERS' && (
                <div className="p-4">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold">System Users</h3>
                    <button
                      onClick={() => setIsCreatingUser(!isCreatingUser)}
                      className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-bold transition shadow-lg shadow-red-500/20 flex items-center gap-2"
                    >
                      <Users className="w-4 h-4" />
                      Add New User
                    </button>
                  </div>

                  {isCreatingUser && (
                    <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 mb-6 flex flex-wrap gap-4 items-end">
                      <div className="flex-1 min-w-[200px]">
                        <label className="block text-xs font-semibold text-slate-400 mb-1">Username</label>
                        <input
                          type="text"
                          value={newUsername}
                          onChange={(e) => setNewUsername(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                          placeholder="e.g., tech1"
                        />
                      </div>
                      <div className="flex-1 min-w-[200px]">
                        <label className="block text-xs font-semibold text-slate-400 mb-1">Password</label>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                          placeholder="••••••••"
                        />
                      </div>
                      <div className="flex-1 min-w-[150px]">
                        <label className="block text-xs font-semibold text-slate-400 mb-1">Role</label>
                        <select
                          value={newUserRole}
                          onChange={(e) => setNewUserRole(e.target.value as any)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                        >
                          <option value="TECHNICIAN">Technician</option>
                          <option value="ADMIN">Admin</option>
                          <option value="DX">DX Approver</option>
                        </select>
                      </div>
                      <button
                        onClick={handleCreateUser}
                        className="bg-green-600 hover:bg-green-500 text-white px-6 py-2 rounded-lg text-sm font-bold transition"
                      >
                        Save User
                      </button>
                    </div>
                  )}

                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-800">
                        <th className="pb-3 font-semibold px-4">Username</th>
                        <th className="pb-3 font-semibold px-4">Role</th>
                        <th className="pb-3 font-semibold px-4 text-right">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users?.map(u => (
                        <tr key={u.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                          <td className="py-4 px-4 text-slate-200 font-mono text-sm">{u.username}</td>
                          <td className="py-4 px-4">
                            <span className={`px-2 py-1 rounded text-[10px] font-bold tracking-wider uppercase border ${
                              u.role === 'ADMIN' ? 'bg-blue-900/50 text-blue-400 border-blue-800/50' :
                              u.role === 'DX' ? 'bg-red-900/50 text-red-400 border-red-800/50' :
                              'bg-slate-800 text-slate-400 border-slate-700'
                            }`}>
                              {u.role}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-slate-500 text-xs text-right">{new Date(u.createdAt).toLocaleDateString()}</td>
                        </tr>
                      ))}
                      {users?.length === 0 && (
                        <tr><td colSpan={3} className="text-center py-8 text-slate-600">No users found.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
