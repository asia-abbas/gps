'use client';

import React from 'react';
import { trpc } from '../_trpc/client';
import { LogOut, Activity, Database } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function MonitorPage() {
  const { data: auditLogs, isLoading } = trpc.dx.getAuditLogs.useQuery();
  const logoutMutation = trpc.auth.logout.useMutation();
  const router = useRouter();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    window.location.href = '/';
  };

  return (
    <main className="min-h-screen bg-slate-950 p-4 md:p-8 font-sans text-slate-200">
      {/* Background glow */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      <div className="max-w-6xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 bg-slate-900/50 p-6 rounded-3xl border border-slate-800 backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <div className="bg-purple-950/50 p-3 rounded-2xl border border-purple-900/50">
              <Activity className="w-8 h-8 text-purple-400" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-100 flex items-center gap-2">
                System Monitor
              </h1>
              <p className="text-sm text-slate-400 mt-1">Read-only view of platform audit logs</p>
            </div>
          </div>
          
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 bg-slate-950 border border-slate-800 hover:border-slate-700 hover:bg-slate-900 text-slate-300 px-4 py-2.5 rounded-xl transition-all text-sm font-semibold w-fit"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </header>

        <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 overflow-hidden shadow-2xl relative">
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex items-center gap-2 mb-6 border-b border-slate-800 pb-4">
            <Database className="w-5 h-5 text-purple-400" />
            <h3 className="text-sm font-bold font-mono text-slate-300 uppercase tracking-wider">System Audit Logs</h3>
            <span className="ml-2 text-xs py-0.5 px-2 rounded-md font-mono bg-purple-950/50 text-purple-300 border border-purple-900/50">
              {auditLogs?.length || 0}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono text-slate-300">
              <thead className="bg-slate-950 text-slate-500 border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-semibold tracking-wider rounded-tl-lg">Date / ID</th>
                  <th className="px-4 py-3 font-semibold tracking-wider">Actor</th>
                  <th className="px-4 py-3 font-semibold tracking-wider">Action</th>
                  <th className="px-4 py-3 font-semibold tracking-wider rounded-tr-lg">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="text-center py-12 text-slate-500 animate-pulse">Loading logs...</td>
                  </tr>
                ) : auditLogs?.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30 transition">
                    <td className="px-4 py-3">
                      <div className="truncate w-24 text-[10px] text-slate-500">{log.id}</div>
                      <div>{new Date(log.createdAt).toLocaleString()}</div>
                    </td>
                    <td className="px-4 py-3 text-purple-300/80 font-bold">{log.actor || 'SYSTEM'}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded text-[10px] font-bold bg-slate-950/50 text-slate-300 border border-slate-700/50">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 max-w-sm truncate" title={log.details}>{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(!isLoading && (!auditLogs || auditLogs.length === 0)) && (
              <div className="text-center py-12 text-slate-500">No logs found.</div>
            )}
          </div>
        </div>

      </div>
    </main>
  );
}
