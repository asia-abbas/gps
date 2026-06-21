'use client';

import React, { useState } from 'react';
import { trpc } from '../_trpc/client';
import {
  ShieldAlert,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RefreshCw,
  Plus,
  FileSpreadsheet,
  Download,
  LogOut,
  FolderSync
} from 'lucide-react';
import * as xlsx from 'xlsx';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<'PENDING' | 'COMPLETED' | 'REMAINING'>('PENDING');
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState('');

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [viewingSwap, setViewingSwap] = useState<any | null>(null);
  const [rejectingSwapId, setRejectingSwapId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // tRPC Queries
  const { data: activeCampaigns, refetch: refetchCampaigns } = trpc.admin.getActiveCampaigns.useQuery();

  // Auto-select first campaign if none selected
  React.useEffect(() => {
    if (activeCampaigns && activeCampaigns.length > 0 && !selectedCampaignId) {
      setSelectedCampaignId(activeCampaigns[0].id);
    }
  }, [activeCampaigns]);

  const activeCampaign = activeCampaigns?.find((c: any) => c.id === selectedCampaignId);

  const {
    data: reconciliation,
    isLoading: loadingRecon,
    refetch: refetchRecon,
  } = trpc.admin.getCampaignReconciliation.useQuery(
    { campaignId: selectedCampaignId },
    { enabled: !!selectedCampaignId, refetchInterval: 10000 }
  );

  // tRPC Mutations
  const createCampaignMutation = trpc.admin.createCampaign.useMutation();
  const uploadVehiclesMutation = trpc.admin.uploadExpectedVehicles.useMutation();
  const approveSwapMutation = trpc.admin.approveSwap.useMutation();
  const rejectSwapMutation = trpc.admin.rejectSwap.useMutation();
  const logoutMutation = trpc.auth.logout.useMutation();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    window.location.href = '/';
  };

  const handleCreateCampaign = async () => {
    if (!newCampaignName.trim()) return;
    await createCampaignMutation.mutateAsync({ name: newCampaignName });
    setIsCreatingCampaign(false);
    setNewCampaignName('');
    refetchCampaigns();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCampaign) return;

    setUploading(true);
    setUploadError(null);

    try {
      const data = await file.arrayBuffer();
      const workbook = xlsx.read(data);
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      // Convert to JSON
      const json = xlsx.utils.sheet_to_json<any>(worksheet);

      // Map rows (assume there's a column called VIN, Vin, or vin)
      const vehicles = json.map(row => {
        // Find the VIN column key case-insensitively
        const keys = Object.keys(row);
        const vinKey = keys.find(k => k.toLowerCase().includes('vin'));
        const makeKey = keys.find(k => k.toLowerCase().includes('make'));
        const modelKey = keys.find(k => k.toLowerCase().includes('model'));
        const yearKey = keys.find(k => k.toLowerCase().includes('year'));

        if (!vinKey || !row[vinKey]) return null;

        return {
          vin: String(row[vinKey]).trim(),
          make: makeKey ? String(row[makeKey]) : undefined,
          model: modelKey ? String(row[modelKey]) : undefined,
          year: yearKey ? parseInt(row[yearKey]) : undefined,
        };
      }).filter(v => v !== null) as { vin: string, make?: string, model?: string, year?: number }[];

      if (vehicles.length === 0) {
        throw new Error("Could not find any valid VINs in the file. Ensure you have a 'VIN' column.");
      }

      await uploadVehiclesMutation.mutateAsync({
        campaignId: activeCampaign.id,
        vehicles,
      });

      refetchRecon();
    } catch (err: any) {
      console.error(err);
      setUploadError(err.message || 'Failed to process file.');
    } finally {
      setUploading(false);
      // Reset file input
      e.target.value = '';
    }
  };

  const handleApproveSwap = async (swapId: string) => {
    await approveSwapMutation.mutateAsync({ swapId });
    refetchRecon();
  };

  const handleRejectSwap = async (swapId: string, reason: string) => {
    if (!reason.trim()) {
      alert("Please provide a rejection reason.");
      return;
    }
    
    await rejectSwapMutation.mutateAsync({ swapId, reason });
    setRejectingSwapId(null);
    setRejectReason('');
    refetchRecon();
  };

  const handleExport = () => {
    if (!reconciliation || reconciliation.completedSwaps.length === 0) return;

    // Create a worksheet from the completed swaps
    const exportData = reconciliation.completedSwaps.map(swap => ({
      'Old VIN': swap.oldVin,
      'IMEI': swap.imei,
      'New VIN': swap.newVin,
      'Status': swap.status,
      'Submitted At': new Date(swap.createdAt).toLocaleString(),
    }));

    const ws = xlsx.utils.json_to_sheet(exportData);
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, "Completed Swaps");

    // Download file
    xlsx.writeFile(wb, `Campaign_Export_${activeCampaign?.name.replace(/\s+/g, '_')}.xlsx`);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 font-sans p-6">
      {/* View Evidence Modal */}
      {viewingSwap && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl relative p-6">
            <button onClick={() => setViewingSwap(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white p-2 bg-slate-800 rounded-full">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-3">
              <ShieldAlert className="text-blue-500 w-8 h-8" />
              Swap Evidence Review
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* OLD VEHICLE DATA */}
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-slate-300 border-b border-slate-700 pb-2">Old Vehicle (Removed)</h3>
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Old VIN</p>
                  <p className="font-mono text-lg text-blue-400">{viewingSwap.oldVin}</p>
                  {viewingSwap.oldVinPhoto && (
                    <img src={viewingSwap.oldVinPhoto} alt="Old VIN" className="mt-3 rounded-lg border border-slate-700 w-full h-32 object-cover" />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">Driver Name</p>
                    <p className="font-mono text-sm text-slate-300">{viewingSwap.oldDriverName || 'N/A'}</p>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">Vehicle Model</p>
                    <p className="font-mono text-sm text-slate-300">{viewingSwap.oldVehicleModel || 'N/A'}</p>
                  </div>
                </div>
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Old Plate</p>
                  <p className="font-mono text-lg text-slate-300">{viewingSwap.extractedOldPlate || 'Not extracted'}</p>
                  {viewingSwap.oldPlatePhoto && (
                    <img src={viewingSwap.oldPlatePhoto} alt="Old Plate" className="mt-3 rounded-lg border border-slate-700 w-full h-32 object-cover" />
                  )}
                </div>
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Tracker IMEI</p>
                  <p className="font-mono text-lg text-amber-400">{viewingSwap.imei}</p>
                  {viewingSwap.imeiPhoto && (
                    <img src={viewingSwap.imeiPhoto} alt="IMEI" className="mt-3 rounded-lg border border-slate-700 w-full h-32 object-cover" />
                  )}
                </div>
              </div>

              {/* NEW VEHICLE DATA */}
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-slate-300 border-b border-slate-700 pb-2">New Vehicle (Installed)</h3>
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">New VIN</p>
                  <p className="font-mono text-lg text-red-400">{viewingSwap.newVin}</p>
                  {viewingSwap.newVinPhoto && (
                    <img src={viewingSwap.newVinPhoto} alt="New VIN" className="mt-3 rounded-lg border border-slate-700 w-full h-32 object-cover" />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">Driver Name</p>
                    <p className="font-mono text-sm text-slate-300">{viewingSwap.newDriverName || 'N/A'}</p>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">Vehicle Model</p>
                    <p className="font-mono text-sm text-slate-300">{viewingSwap.newVehicleModel || 'N/A'}</p>
                  </div>
                </div>
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">New Plate</p>
                  <p className="font-mono text-lg text-slate-300">{viewingSwap.extractedNewPlate || 'Not extracted'}</p>
                  {viewingSwap.newPlatePhoto && (
                    <img src={viewingSwap.newPlatePhoto} alt="New Plate" className="mt-3 rounded-lg border border-slate-700 w-full h-32 object-cover" />
                  )}
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-3 border-t border-slate-800 pt-6">
              <button 
                onClick={() => setViewingSwap(null)}
                className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingSwapId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold mb-4 text-white">Reject Swap Request</h2>
            <p className="text-slate-400 text-sm mb-4">Please provide a reason. The technician will see this and must fix the issue before resubmitting.</p>
            <textarea
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-white mb-4 h-32 focus:outline-none focus:border-red-500"
              placeholder="e.g., IMEI photo is too blurry, please retake."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setRejectingSwapId(null)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg font-semibold hover:bg-slate-700 transition">Cancel</button>
              <button onClick={() => handleRejectSwap(rejectingSwapId, rejectReason)} className="px-6 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-500 transition shadow-lg shadow-red-500/20">Submit Rejection</button>
            </div>
          </div>
        </div>
      )}
      {/* Top Navigation */}
      <div className="max-w-6xl mx-auto flex justify-between items-center bg-slate-900/60 backdrop-blur-md px-6 py-4 rounded-2xl border border-slate-800 shadow-xl mb-8">
        <div className="flex items-center gap-3">
          <FolderSync className="w-7 h-7 text-toyota-500" />
          <span className="font-bold text-xl tracking-wider">SwapTrack Admin</span>
        </div>
        <div className="flex gap-4 items-center">
          <span className="text-[10px] bg-red-900/30 border border-red-800/50 text-red-400 font-mono py-1 px-3 rounded-full uppercase tracking-wider">
            Reconciliation Dashboard
          </span>
          <button onClick={handleLogout} className="text-slate-400 hover:text-slate-200 transition p-1">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Campaign Controls */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 p-6 shadow-xl">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-toyota-500" />
              Active Campaign
            </h2>

            {activeCampaign ? (
              <div className="space-y-4">
                <div className="p-4 bg-red-900/20 border border-red-500/30 rounded-xl">
                  <p className="text-xs text-red-300 uppercase tracking-wider mb-1 font-semibold">Current Batch</p>
                  <p className="text-xl font-bold text-white">{activeCampaign.name}</p>
                  <p className="text-xs text-slate-400 mt-2">Started {new Date(activeCampaign.createdAt).toLocaleDateString()}</p>
                </div>

                <div className="pt-4 border-t border-slate-800">
                  <p className="text-sm font-semibold mb-3">Upload Expected Vehicles</p>
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-700 border-dashed rounded-xl cursor-pointer bg-slate-900/50 hover:bg-slate-800/50 transition">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      {uploading ? (
                        <RefreshCw className="w-8 h-8 text-slate-400 animate-spin mb-2" />
                      ) : (
                        <FileSpreadsheet className="w-8 h-8 text-toyota-500 mb-2" />
                      )}
                      <p className="mb-2 text-sm text-slate-300">
                        <span className="font-semibold">Click to upload</span> CSV or Excel
                      </p>
                      <p className="text-xs text-slate-500">Must contain a 'VIN' column</p>
                    </div>
                    <input type="file" className="hidden" accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" onChange={handleFileUpload} disabled={uploading} />
                  </label>
                  {uploadError && <p className="text-red-400 text-xs mt-2">{uploadError}</p>}
                </div>

                <button
                  onClick={() => setIsCreatingCampaign(true)}
                  className="w-full mt-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm font-semibold transition"
                >
                  Start New Campaign
                </button>
              </div>
            ) : isCreatingCampaign ? (
              <div className="space-y-4">
                <input
                  type="text"
                  value={newCampaignName}
                  onChange={e => setNewCampaignName(e.target.value)}
                  placeholder="e.g., Summer 2026 Fleet Rotation"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-toyota-500"
                />
                <div className="flex gap-2">
                  <button onClick={handleCreateCampaign} className="flex-1 bg-toyota-500 hover:bg-red-600 text-white font-bold py-3 rounded-xl transition">Start</button>
                  <button onClick={() => setIsCreatingCampaign(false)} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-xl transition">Cancel</button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsCreatingCampaign(true)}
                className="w-full py-4 border-2 border-dashed border-toyota-500/30 rounded-xl flex items-center justify-center gap-2 text-red-400 hover:bg-red-500/10 transition"
              >
                <Plus className="w-5 h-5" />
                <span className="font-bold">Start New Campaign</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Reconciliation Data */}
        <div className="lg:col-span-2 space-y-6">
          {/* Metrics Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900/80 rounded-2xl border border-blue-500/50 p-4 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                <Clock className="w-12 h-12 text-blue-500" />
              </div>
              <p className="text-blue-400 text-[10px] font-bold uppercase tracking-wider mb-1">Pending Approvals</p>
              <p className="text-3xl font-black text-white">{loadingRecon ? '-' : reconciliation?.pendingSwaps.length}</p>
            </div>

            <div className="bg-slate-900/80 rounded-2xl border border-amber-900/50 p-4 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                <AlertTriangle className="w-12 h-12 text-amber-500" />
              </div>
              <p className="text-amber-400 text-[10px] font-bold uppercase tracking-wider mb-1">Unlisted Swaps</p>
              <p className="text-3xl font-black text-white">{loadingRecon ? '-' : reconciliation?.pendingSwaps.filter(s => !s.isExpected).length}</p>
            </div>

            <div className="bg-slate-900/80 rounded-2xl border border-toyota-500/50 p-4 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                <CheckCircle2 className="w-12 h-12 text-toyota-500" />
              </div>
              <p className="text-red-400 text-[10px] font-bold uppercase tracking-wider mb-1">Completed Swaps</p>
              <p className="text-3xl font-black text-white">{loadingRecon ? '-' : reconciliation?.completedSwaps.length}</p>
            </div>

            <div className="bg-slate-900/80 rounded-2xl border border-slate-700/50 p-4 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                <FileSpreadsheet className="w-12 h-12 text-slate-400" />
              </div>
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Remaining (Excel)</p>
              <p className="text-3xl font-black text-white">{loadingRecon ? '-' : reconciliation?.remainingCount}</p>
            </div>
          </div>

          {/* Data Tables */}
          <div className="bg-slate-900/80 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col h-[500px]">
            <div className="flex items-center justify-between border-b border-slate-800 px-2 bg-slate-900">
              <div className="flex">
                <button
                  onClick={() => setActiveTab('PENDING')}
                  className={`px-6 py-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'PENDING' ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
                >
                  Pending
                </button>
                <button
                  onClick={() => setActiveTab('COMPLETED')}
                  className={`px-6 py-4 text-sm font-bold border-b-2 transition-colors ${activeTab === 'COMPLETED' ? 'border-toyota-500 text-red-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
                >
                  Completed
                </button>
                <button
                  onClick={() => setActiveTab('REMAINING')}
                  className={`py-3 px-1 border-b-2 text-sm font-semibold transition ${
                    activeTab === 'REMAINING' ? 'border-amber-500 text-amber-500' : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Remaining Cars ({reconciliation?.remainingWorkload.length || 0})
                </button>
              </div>
              <div className="px-4">
                <button
                  onClick={handleExport}
                  disabled={!reconciliation || reconciliation.completedSwaps.length === 0}
                  className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 px-4 py-2 rounded-lg text-sm font-semibold transition"
                >
                  <Download className="w-4 h-4" />
                  Export
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4">
              {/* Header Action Bar */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div className="flex items-center gap-4">
              <h2 className="text-2xl font-bold text-slate-100">Live Dashboard</h2>
              {activeCampaigns && activeCampaigns.length > 0 && (
                <select
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-red-500 transition"
                >
                  {activeCampaigns.map((camp: any) => (
                    <option key={camp.id} value={camp.id}>{camp.name}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
              {loadingRecon ? (
                <div className="flex justify-center items-center h-full">
                  <RefreshCw className="w-8 h-8 text-slate-600 animate-spin" />
                </div>
              ) : activeTab === 'PENDING' ? (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-800">
                      <th className="pb-3 font-semibold">Scanned VIN</th>
                      <th className="pb-3 font-semibold">Status / Match</th>
                      <th className="pb-3 font-semibold">Date</th>
                      <th className="pb-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reconciliation?.pendingSwaps.map(swap => (
                      <tr key={swap.id} className="border-b border-slate-800/50 hover:bg-slate-800/20">
                        <td className="py-3 font-mono text-sm text-blue-300">
                          {swap.newVin}
                        </td>
                        <td className="py-3">
                          {swap.isExpected ? (
                            <span className="bg-emerald-900/50 text-emerald-400 px-2 py-1 rounded text-[10px] font-bold tracking-wider uppercase border border-emerald-800/50">Matches Expected</span>
                          ) : (
                            <span className="bg-amber-900/50 text-amber-400 px-2 py-1 rounded text-[10px] font-bold tracking-wider uppercase border border-amber-800/50">Unlisted Vehicle</span>
                          )}
                        </td>
                        <td className="py-3 text-slate-500 text-xs">{new Date(swap.createdAt).toLocaleDateString()}</td>
                        <td className="py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => setViewingSwap(swap)}
                              className="bg-slate-800/80 border border-slate-700 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold transition"
                            >
                              View Evidence
                            </button>
                            <button
                              onClick={() => setRejectingSwapId(swap.id)}
                              className="bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => handleApproveSwap(swap.id)}
                              className="bg-blue-600/20 border border-blue-500/30 hover:bg-blue-500 text-blue-300 hover:text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition"
                            >
                              Approve
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {reconciliation?.pendingSwaps.length === 0 && (
                      <tr><td colSpan={4} className="text-center py-8 text-slate-600">No pending approvals!</td></tr>
                    )}
                  </tbody>
                </table>
              ) : activeTab === 'COMPLETED' ? (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-800">
                      <th className="pb-3 font-semibold">New VIN (Uploaded)</th>
                      <th className="pb-3 font-semibold">Old VIN (Removed)</th>
                      <th className="pb-3 font-semibold">IMEI Installed</th>
                      <th className="pb-3 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reconciliation?.completedSwaps.map(swap => (
                      <tr key={swap.id} className="border-b border-slate-800/50 hover:bg-slate-800/20">
                        <td className="py-3 text-red-400 font-mono text-sm">{swap.newVin}</td>
                        <td className="py-3 text-slate-300 font-mono text-sm">{swap.oldVin}</td>
                        <td className="py-3 text-slate-300 font-mono text-sm">{swap.imei}</td>
                        <td className="py-3 text-slate-500 text-xs">{new Date(swap.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {reconciliation?.completedSwaps.length === 0 && (
                      <tr><td colSpan={4} className="text-center py-8 text-slate-600">No completed swaps yet.</td></tr>
                    )}
                  </tbody>
                </table>
              ) : activeTab === 'REMAINING' ? (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-800">
                      <th className="pb-3 font-semibold">Expected VIN</th>
                      <th className="pb-3 font-semibold">Make/Model</th>
                      <th className="pb-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reconciliation?.remainingWorkload.map(v => (
                      <tr key={v.id} className="border-b border-slate-800/50 hover:bg-slate-800/20">
                        <td className="py-3 text-slate-200 font-mono text-sm">{v.vin}</td>
                        <td className="py-3 text-slate-400 text-sm">{v.make || '-'} {v.model || ''}</td>
                        <td className="py-3">
                          <span className="bg-slate-800 text-slate-400 px-2 py-1 rounded text-xs font-semibold">Pending Swap</span>
                        </td>
                      </tr>
                    ))}
                    {reconciliation?.remainingWorkload.length === 0 && (
                      <tr><td colSpan={3} className="text-center py-8 text-slate-600">All expected vehicles swapped!</td></tr>
                    )}
                  </tbody>
                </table>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
