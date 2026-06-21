'use client';

import React, { useState } from 'react';
import { trpc } from '../_trpc/client';
import { 
  Camera, 
  Cpu, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight, 
  ArrowLeft, 
  RefreshCw, 
  ShieldAlert, 
  Car,
  Database,
  LogOut
} from 'lucide-react';
import Link from 'next/link';

export default function TechnicianPage() {
  const [activeTab, setActiveTab] = useState<'new' | 'history'>('new');
  const { data: myRequests, isLoading: myRequestsLoading } = trpc.technician.getMyRequests.useQuery(undefined, { enabled: activeTab === 'history' });
  const { data: activeCampaigns } = trpc.technician.getActiveCampaigns.useQuery();
  const [selectedCampaignId, setSelectedCampaignId] = useState('');

  const currentCampaign = activeCampaigns?.find(c => c.id === selectedCampaignId);

  // Update selected campaign automatically if there's only one
  React.useEffect(() => {
    if (activeCampaigns?.length === 1 && !selectedCampaignId) {
      setSelectedCampaignId(activeCampaigns[0].id);
    }
  }, [activeCampaigns]);

  // Wizard steps: 1 = Capture Old Car VIN & IMEI, 2 = Capture New Car VIN, 3 = Confirmation & Submit
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form states
  const [oldVin, setOldVin] = useState('');
  const [imei, setImei] = useState('');
  const [newVin, setNewVin] = useState('');
  
  const [oldDriverName, setOldDriverName] = useState('');
  const [oldVehicleModel, setOldVehicleModel] = useState('');
  const [newDriverName, setNewDriverName] = useState('');
  const [newVehicleModel, setNewVehicleModel] = useState('');

  // Image files (as base64)
  const [oldVinPhoto, setOldVinPhoto] = useState<string | null>(null);
  const [imeiPhoto, setImeiPhoto] = useState<string | null>(null);
  const [newVinPhoto, setNewVinPhoto] = useState<string | null>(null);
  const [oldPlatePhoto, setOldPlatePhoto] = useState<string | null>(null);
  const [newPlatePhoto, setNewPlatePhoto] = useState<string | null>(null);

  // Raw Files for webhook validation
  const [oldVinFile, setOldVinFile] = useState<File | null>(null);
  const [imeiFile, setImeiFile] = useState<File | null>(null);
  const [oldPlateFile, setOldPlateFile] = useState<File | null>(null);
  const [newVinFile, setNewVinFile] = useState<File | null>(null);
  const [newPlateFile, setNewPlateFile] = useState<File | null>(null);
  const [validatingWebhook, setValidatingWebhook] = useState(false);
  const [isStep1Validated, setIsStep1Validated] = useState(false);
  const [validatingNewVehicleWebhook, setValidatingNewVehicleWebhook] = useState(false);
  const [isStep2Validated, setIsStep2Validated] = useState(false);

  // Extracted values (saved raw from OCR for auditing)
  const [extractedOldVin, setExtractedOldVin] = useState('');
  const [extractedImei, setExtractedImei] = useState('');
  const [extractedNewVin, setExtractedNewVin] = useState('');
  const [extractedOldPlate, setExtractedOldPlate] = useState('');
  const [extractedNewPlate, setExtractedNewPlate] = useState('');

  // Loading states for OCR
  const [loadingOldVinOcr, setLoadingOldVinOcr] = useState(false);
  const [loadingImeiOcr, setLoadingImeiOcr] = useState(false);
  const [loadingNewVinOcr, setLoadingNewVinOcr] = useState(false);
  const [loadingOldPlateOcr, setLoadingOldPlateOcr] = useState(false);
  const [loadingNewPlateOcr, setLoadingNewPlateOcr] = useState(false);

  // OCR Source flags (tells user if values were extracted by AI or simulated)
  const [oldVinOcrIsMock, setOldVinOcrIsMock] = useState(false);
  const [imeiOcrIsMock, setImeiOcrIsMock] = useState(false);
  const [newVinOcrIsMock, setNewVinOcrIsMock] = useState(false);
  const [oldPlateOcrIsMock, setOldPlateOcrIsMock] = useState(false);
  const [newPlateOcrIsMock, setNewPlateOcrIsMock] = useState(false);

  // Overall Submission states
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);

  // tRPC mutations
  const ocrMutation = trpc.technician.ocrImage.useMutation();
  const submitMutation = trpc.technician.submitSwapRequest.useMutation();
  const logoutMutation = trpc.auth.logout.useMutation();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    window.location.href = '/';
  };

  // Helper to convert browser File to base64
  const toBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  // Handler for uploading Old VIN Photo
  const handleOldVinPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setOldVinFile(file);
    setIsStep1Validated(false);
    try {
      const base64 = await toBase64(file);
      setOldVinPhoto(base64);
    } catch (err: unknown) {
      console.error(err);
    }
  };

  // Handler for uploading IMEI Photo
  const handleImeiPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImeiFile(file);
    setIsStep1Validated(false);
    try {
      const base64 = await toBase64(file);
      setImeiPhoto(base64);
    } catch (err: unknown) {
      console.error(err);
    }
  };

  // Handler for uploading New VIN Photo
  const handleNewVinPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setNewVinFile(file);
    setIsStep2Validated(false);
    try {
      const base64 = await toBase64(file);
      setNewVinPhoto(base64);
    } catch (err: unknown) {
      console.error(err);
    }
  };

  const handleOldPlatePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setOldPlateFile(file);
    setIsStep1Validated(false);
    try {
      const base64 = await toBase64(file);
      setOldPlatePhoto(base64);
    } catch (err: unknown) {
      console.error(err);
    }
  };

  const handleWebhookValidate = async () => {
    if (!oldVinFile || !imeiFile) {
      setSubmissionError("Please upload at least the Old VIN and IMEI photos to proceed.");
      return;
    }

    setValidatingWebhook(true);
    setSubmissionError(null);

    try {
      const formData = new FormData();
      formData.append('old_vin', oldVinFile);
      formData.append('imei', imeiFile);
      if (oldPlateFile) {
        formData.append('plate', oldPlateFile);
      }

      const webhookUrl = process.env.NEXT_PUBLIC_N8N_WEBHOOK_VALIDATE_SWAP || 'http://localhost:5678/webhook/validate-swap';
      const response = await fetch(webhookUrl, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Webhook failed with status: ${response.status}`);
      }

      const data = await response.json();
      
      const resultObj = Array.isArray(data) ? data[0] : data;
      
      
      if (resultObj.old_vin) {
        setOldVin(resultObj.old_vin);
        setExtractedOldVin(resultObj.old_vin);
      }
      if (resultObj.imei) {
        setImei(resultObj.imei);
        setExtractedImei(resultObj.imei);
      }
      if (resultObj.plate) {
        setExtractedOldPlate(resultObj.plate);
      }
      
      setIsStep1Validated(true);
    } catch (error: any) {
      console.error('Webhook Error:', error);
      setSubmissionError(error.message || 'Failed to validate images via AI. Please try again.');
    } finally {
      setValidatingWebhook(false);
    }
  };

  const handleWebhookValidateNewVehicle = async () => {
    if (!newVinFile) {
      setSubmissionError("Please upload the New VIN photo to validate.");
      return;
    }

    setValidatingNewVehicleWebhook(true);
    setSubmissionError(null);

    try {
      const formData = new FormData();
      formData.append('new_vin', newVinFile);
      if (newPlateFile) {
        formData.append('new_plate', newPlateFile);
      }

      const webhookUrl = process.env.NEXT_PUBLIC_N8N_WEBHOOK_VALIDATE_SWAP || 'http://localhost:5678/webhook/validate-swap';
      const response = await fetch(webhookUrl, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Webhook failed with status: ${response.status}`);
      }

      const data = await response.json();
      
      const resultObj = Array.isArray(data) ? data[0] : data;
      
      if (resultObj.new_vin) {
        setNewVin(resultObj.new_vin);
        setExtractedNewVin(resultObj.new_vin);
      }
      if (resultObj.new_plate) {
        setExtractedNewPlate(resultObj.new_plate);
      }
      
      setIsStep2Validated(true);
    } catch (error: any) {
      console.error('Webhook Error:', error);
      setSubmissionError(error.message || 'Failed to validate new vehicle images via webhook');
    } finally {
      setValidatingNewVehicleWebhook(false);
    }
  };

  const handleNewPlatePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setNewPlateFile(file);
    setIsStep2Validated(false);
    try {
      const base64 = await toBase64(file);
      setNewPlatePhoto(base64);
    } catch (err: unknown) {
      console.error(err);
    }
  };

  // Submit the swap request
  const handleSubmit = async () => {
    if (!oldVin || !imei || !newVin) {
      setSubmissionError('All fields (Old VIN, IMEI, and New VIN) are required.');
      return;
    }

    setSubmitting(true);
    setSubmissionError(null);

    try {
      const submitData = {
        oldVin,
        imei,
        newVin,
        oldVinPhoto: oldVinPhoto || undefined,
        imeiPhoto: imeiPhoto || undefined,
        newVinPhoto: newVinPhoto || undefined,
        oldPlatePhoto: oldPlatePhoto || undefined,
        newPlatePhoto: newPlatePhoto || undefined,
        extractedOldVin,
        extractedImei,
        extractedNewVin,
        extractedOldPlate,
        extractedNewPlate,
        oldDriverName,
        oldVehicleModel,
        newDriverName,
        newVehicleModel,
        campaignId: selectedCampaignId,
        id: editingRequestId || undefined,
      };
      const result = await submitMutation.mutateAsync(submitData);

      if (result.success) {
        setSubmissionSuccess(true);
        setRequestId(result.requestId);
        setStep(3);
      }
    } catch (err: unknown) {
      console.error('Submission Error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Swap validation failed.';
      setSubmissionError(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setStep(1);
    setOldVin('');
    setImei('');
    setNewVin('');
    setOldVinPhoto(null);
    setImeiPhoto(null);
    setNewVinPhoto(null);
    setOldPlatePhoto(null);
    setNewPlatePhoto(null);
    setOldDriverName('');
    setOldVehicleModel('');
    setNewDriverName('');
    setNewVehicleModel('');
    setExtractedOldVin('');
    setExtractedImei('');
    setExtractedNewVin('');
    setExtractedOldPlate('');
    setExtractedNewPlate('');
    setOldVinFile(null);
    setImeiFile(null);
    setOldPlateFile(null);
    setNewVinFile(null);
    setNewPlateFile(null);
    setSubmissionError(null);
    setSubmissionSuccess(false);
    setRequestId(null);
    setEditingRequestId(null);
  };

  const handleEditRequest = (request: any) => {
    setOldVin(request.oldVin);
    setImei(request.imei);
    setNewVin(request.newVin);
    setOldVinPhoto(request.oldVinPhoto || null);
    setImeiPhoto(request.imeiPhoto || null);
    setNewVinPhoto(request.newVinPhoto || null);
    setOldPlatePhoto(request.oldPlatePhoto || null);
    setNewPlatePhoto(request.newPlatePhoto || null);
    setExtractedOldVin(request.extractedOldVin || '');
    setExtractedImei(request.extractedImei || '');
    setExtractedNewVin(request.extractedNewVin || '');
    setExtractedOldPlate(request.extractedOldPlate || '');
    setExtractedNewPlate(request.extractedNewPlate || '');
    setOldDriverName(request.oldDriverName || '');
    setOldVehicleModel(request.oldVehicleModel || '');
    setNewDriverName(request.newDriverName || '');
    setNewVehicleModel(request.newVehicleModel || '');
    setSelectedCampaignId(request.campaignId || '');
    setEditingRequestId(request.id);
    setActiveTab('new');
    setStep(1);
    setSubmissionError(null);
    setSubmissionSuccess(false);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center p-4 md:p-8 font-sans">
      {/* Header */}
      <div className="w-full max-w-lg mb-6 flex justify-between items-center bg-slate-900/60 backdrop-blur-md px-6 py-4 rounded-2xl border border-slate-800 shadow-xl">
        <div className="flex items-center gap-2">
          <Car className="w-6 h-6 text-red-400 animate-pulse" />
          <span className="font-bold text-lg tracking-wider text-slate-100">SwapTrack</span>
        </div>
        <div className="flex gap-3 items-center">
          <span className="text-[10px] bg-slate-800 border border-slate-700 text-red-400 font-mono py-1 px-2.5 rounded-full uppercase tracking-wider">
            Technician App
          </span>
          <button onClick={handleLogout} className="text-slate-400 hover:text-slate-200 transition p-1" title="Logout">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Active Campaign Banner */}
      {currentCampaign && (
        <div className="w-full max-w-lg mb-6 bg-purple-900/40 border border-purple-500/30 rounded-xl px-4 py-3 flex items-center justify-between shadow-lg shadow-purple-900/10">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
            <span className="text-sm font-medium text-purple-100">
              Target Campaign: <strong className="text-white">{currentCampaign.name}</strong>
            </span>
          </div>
          <span className="text-[10px] text-purple-300 uppercase tracking-widest font-mono">
            {currentCampaign.id.split('-')[0]}
          </span>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="w-full max-w-lg flex gap-2 mb-6">
        <button 
           onClick={() => setActiveTab('new')}
           className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${activeTab === 'new' ? 'bg-toyota-500 text-white shadow-lg shadow-toyota-500/20' : 'bg-slate-900/60 text-slate-400 hover:bg-slate-800 border border-slate-800'}`}>
           New Swap
        </button>
        <button 
           onClick={() => setActiveTab('history')}
           className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${activeTab === 'history' ? 'bg-toyota-500 text-white shadow-lg shadow-toyota-500/20' : 'bg-slate-900/60 text-slate-400 hover:bg-slate-800 border border-slate-800'}`}>
           My Tickets
        </button>
      </div>

      {activeTab === 'history' && (
        <div className="w-full max-w-lg space-y-4">
          {myRequestsLoading ? (
            <div className="text-center py-12 text-slate-500 font-mono text-xs animate-pulse">Loading history...</div>
          ) : !myRequests || myRequests.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/20 border border-slate-800/60 rounded-2xl text-slate-500">
              <p className="text-sm font-semibold">No swap requests submitted yet.</p>
            </div>
          ) : (
            myRequests.map(request => (
              <div key={request.id} className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5 relative">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <div className="text-[10px] text-slate-500 font-mono select-all">TICKET: {request.id.substring(0,8)}...</div>
                    <div className="text-xs font-bold text-slate-300 mt-1">{new Date(request.createdAt).toLocaleString()}</div>
                  </div>
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase font-mono ${
                    request.status === 'COMPLETED' ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-900/60' :
                    request.status === 'FAILED' || request.status === 'REJECTED' || request.status === 'REJECTED_BY_ADMIN' || request.status === 'REJECTED_BY_DX' ? 'bg-red-950/80 text-red-400 border border-red-900/60' :
                    'bg-blue-950/80 text-blue-400 border border-blue-900/60'
                  }`}>
                    {request.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-xs font-mono mb-3 bg-slate-950/50 p-3 rounded-xl border border-slate-800/50">
                  <div><span className="text-slate-500 block text-[9px] mb-0.5">Old VIN:</span> <span className="text-slate-300 select-all tracking-wider">{request.oldVin}</span></div>
                  <div><span className="text-slate-500 block text-[9px] mb-0.5">New VIN:</span> <span className="text-toyota-400 select-all tracking-wider">{request.newVin}</span></div>
                  <div className="col-span-2"><span className="text-slate-500 block text-[9px] mb-0.5">GPS IMEI:</span> <span className="text-slate-300 select-all tracking-wider">{request.imei}</span></div>
                </div>
                {(request.status === 'FAILED' || request.status === 'REJECTED' || request.status === 'REJECTED_BY_ADMIN' || request.status === 'REJECTED_BY_DX') && request.validationError && (
                  <div className="bg-red-950/40 border border-red-900/40 rounded-xl p-3 text-red-400 text-xs flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p>{request.validationError}</p>
                      <button 
                        onClick={() => handleEditRequest(request)}
                        className="mt-3 bg-red-900/80 hover:bg-red-800 text-white px-3 py-1.5 rounded-lg font-bold text-[10px] transition-colors"
                      >
                        EDIT & RESUBMIT
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'new' && (
        <>
          {/* Main Container */}
          <div className="w-full max-w-lg bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
        {/* Neon blur decorations */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-red-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-red-500/10 rounded-full blur-3xl" />

        {/* Wizard Progress Bar */}
        {!submissionSuccess && (
          <div className="mb-8">
            <div className="flex justify-between text-xs text-slate-400 font-mono mb-2 px-1">
              <span className={step >= 1 ? "text-red-400 font-bold" : ""}>1. OLD VEHICLE</span>
              <span className={step >= 2 ? "text-red-400 font-bold" : ""}>2. NEW VEHICLE</span>
              <span className={step >= 3 ? "text-red-400 font-bold" : ""}>3. CONFIRM</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-red-500 to-red-400 transition-all duration-300"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Campaign Selector */}
        {activeCampaigns && activeCampaigns.length > 0 && step === 1 && !submissionSuccess && (
          <div className="mb-6 animate-in fade-in duration-300">
            <label className="text-xs font-semibold text-slate-400 mb-1.5 block">Target Campaign</label>
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-red-500 transition appearance-none"
            >
              <option value="" disabled>Select a campaign...</option>
              {activeCampaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Global Error Banner */}
        {submissionError && (
          <div className="mb-6 bg-red-950/60 border border-red-800/80 rounded-2xl p-4 flex gap-3 items-start animate-in fade-in slide-in-from-top-2 duration-300">
            <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-red-300">Validation / System Error</h4>
              <p className="text-xs text-red-200/90 mt-1 leading-relaxed">{submissionError}</p>
            </div>
          </div>
        )}

        {/* Step 1: Capture Old Vehicle VIN & IMEI */}
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-100">Capture Active Vehicle</h2>
              <p className="text-xs text-slate-400">Upload photos of the old car VIN plate and GPS IMEI label to extract records automatically.</p>
            </div>

            {/* Old VIN Capture */}
            <div className="space-y-3">
              <label className="text-sm font-semibold text-slate-300 flex justify-between items-center">
                <span>1. Old Vehicle VIN Photo</span>
                {oldVinOcrIsMock && (
                  <span className="text-[10px] text-amber-400 bg-amber-950/40 border border-amber-900/60 px-2 py-0.5 rounded-full font-mono">Mock Mode Active</span>
                )}
              </label>
              
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                {/* Photo Upload Area */}
                <div className="md:col-span-2 relative h-32 rounded-2xl border-2 border-dashed border-slate-700 hover:border-red-500/50 bg-slate-900/60 flex flex-col justify-center items-center cursor-pointer overflow-hidden transition-all duration-200 group">
                  {oldVinPhoto ? (
                    <>
                      <img src={oldVinPhoto} alt="Old VIN preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                        <Camera className="w-6 h-6 text-slate-300" />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-500">
                      <Camera className="w-6 h-6" />
                      <span className="text-[10px] font-mono">CAPTURE VIN</span>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleOldVinPhotoChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  {loadingOldVinOcr && (
                    <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-1.5">
                      <RefreshCw className="w-5 h-5 text-red-400 animate-spin" />
                      <span className="text-[10px] text-red-400 font-mono">GEMINI OCR...</span>
                    </div>
                  )}
                </div>

                {/* Extracted Input */}
                <div className="md:col-span-3 space-y-2">
                  <div className="relative">
                    <input
                      type="text"
                      value={oldVin}
                      onChange={(e) => setOldVin(e.target.value.toUpperCase())}
                      placeholder="Extracted VIN (Auto-filled)"
                      maxLength={17}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-mono tracking-widest text-slate-200 focus:outline-none focus:border-red-500 transition uppercase"
                    />
                    {oldVin && (
                      <span className="absolute right-3 top-3 text-[10px] text-red-400 flex items-center gap-1 font-mono">
                        <Cpu className="w-3.5 h-3.5" /> OCR
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Please verify the 17-character VIN. Edit directly if Gemini misread any characters.
                  </p>
                </div>
              </div>

              {/* Driver & Model Inputs for Old Vehicle */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1.5 block">Driver Name</label>
                  <input
                    type="text"
                    value={oldDriverName}
                    onChange={(e) => setOldDriverName(e.target.value)}
                    placeholder="e.g., John Doe"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-red-500 transition"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1.5 block">Vehicle Make & Model</label>
                  <input
                    type="text"
                    value={oldVehicleModel}
                    onChange={(e) => setOldVehicleModel(e.target.value)}
                    placeholder="e.g., Toyota Camry 2018"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-red-500 transition"
                  />
                </div>
              </div>
            </div>

            {/* GPS IMEI Capture */}
            <div className="space-y-3 pt-2">
              <label className="text-sm font-semibold text-slate-300 flex justify-between items-center">
                <span>2. GPS IMEI Photo</span>
                {imeiOcrIsMock && (
                  <span className="text-[10px] text-amber-400 bg-amber-950/40 border border-amber-900/60 px-2 py-0.5 rounded-full font-mono">Mock Mode Active</span>
                )}
              </label>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                {/* Photo Upload Area */}
                <div className="md:col-span-2 relative h-32 rounded-2xl border-2 border-dashed border-slate-700 hover:border-red-500/50 bg-slate-900/60 flex flex-col justify-center items-center cursor-pointer overflow-hidden transition-all duration-200 group">
                  {imeiPhoto ? (
                    <>
                      <img src={imeiPhoto} alt="IMEI preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                        <Camera className="w-6 h-6 text-slate-300" />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-500">
                      <Camera className="w-6 h-6" />
                      <span className="text-[10px] font-mono">CAPTURE IMEI</span>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleImeiPhotoChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  {loadingImeiOcr && (
                    <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-1.5">
                      <RefreshCw className="w-5 h-5 text-red-400 animate-spin" />
                      <span className="text-[10px] text-red-400 font-mono">GEMINI OCR...</span>
                    </div>
                  )}
                </div>

                {/* Extracted Input */}
                <div className="md:col-span-3 space-y-2">
                  <div className="relative">
                    <input
                      type="text"
                      value={imei}
                      onChange={(e) => setImei(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="Extracted IMEI (Auto-filled)"
                      maxLength={15}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-mono tracking-widest text-slate-200 focus:outline-none focus:border-red-500 transition"
                    />
                    {imei && (
                      <span className="absolute right-3 top-3 text-[10px] text-red-400 flex items-center gap-1 font-mono">
                        <Cpu className="w-3.5 h-3.5" /> OCR
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Verify the 15-digit IMEI. Correct manually if needed.
                  </p>
                </div>
              </div>
            </div>

            {/* Old Plate Capture */}
            <div className="space-y-3 pt-2">
              <label className="text-sm font-semibold text-slate-300 flex justify-between items-center">
                <span>3. Old Plate Photo (Optional)</span>
                {oldPlateOcrIsMock && (
                  <span className="text-[10px] text-amber-400 bg-amber-950/40 border border-amber-900/60 px-2 py-0.5 rounded-full font-mono">Mock Mode Active</span>
                )}
              </label>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                {/* Photo Upload Area */}
                <div className="md:col-span-2 relative h-32 rounded-2xl border-2 border-dashed border-slate-700 hover:border-red-500/50 bg-slate-900/60 flex flex-col justify-center items-center cursor-pointer overflow-hidden transition-all duration-200 group">
                  {oldPlatePhoto ? (
                    <>
                      <img src={oldPlatePhoto} alt="Old Plate preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                        <Camera className="w-6 h-6 text-slate-300" />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-500">
                      <Camera className="w-6 h-6" />
                      <span className="text-[10px] font-mono">CAPTURE PLATE</span>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleOldPlatePhotoChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  {loadingOldPlateOcr && (
                    <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-1.5">
                      <RefreshCw className="w-5 h-5 text-red-400 animate-spin" />
                      <span className="text-[10px] text-red-400 font-mono">GEMINI OCR...</span>
                    </div>
                  )}
                </div>

                {/* Extracted Input */}
                <div className="md:col-span-3 space-y-2">
                  <div className="relative">
                    <input
                      type="text"
                      value={extractedOldPlate}
                      onChange={(e) => setExtractedOldPlate(e.target.value.toUpperCase())}
                      placeholder="Extracted Plate (Auto-filled)"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-mono tracking-widest text-slate-200 focus:outline-none focus:border-red-500 transition uppercase"
                    />
                    {extractedOldPlate && (
                      <span className="absolute right-3 top-3 text-[10px] text-red-400 flex items-center gap-1 font-mono">
                        <Cpu className="w-3.5 h-3.5" /> OCR
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Verify the license plate number. Correct manually if needed.
                  </p>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-4 flex justify-end gap-4 border-t border-slate-800 mt-6 pb-2">
              <button
                type="button"
                onClick={() => {
                  if (!isStep1Validated) {
                    handleWebhookValidate();
                  } else {
                    setStep(2);
                  }
                }}
                disabled={!oldVinFile || !imeiFile || validatingWebhook || !selectedCampaignId}
                className={`font-bold px-8 py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all w-full md:w-auto ${
                  isStep1Validated
                    ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950 shadow-emerald-950/20'
                    : 'bg-red-500 hover:bg-red-600 text-slate-950 shadow-red-950/20'
                } disabled:bg-slate-800 disabled:text-slate-500`}
              >
                {validatingWebhook ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>EXTRACTING DATA...</span>
                  </>
                ) : (
                  <>
                    <span>{!isStep1Validated ? 'Extract & Continue' : 'Looks Good, Next Step'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Capture New Vehicle VIN */}
        {step === 2 && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                <ArrowLeft 
                  onClick={() => setStep(1)} 
                  className="w-5 h-5 text-slate-400 hover:text-slate-100 cursor-pointer"
                />
                Capture New Vehicle
              </h2>
              <p className="text-xs text-slate-400">Capture the photo of the new vehicle VIN plate to assign the existing tracker to it.</p>
            </div>

            {/* New VIN Capture */}
            <div className="space-y-3">
              <label className="text-sm font-semibold text-slate-300 flex justify-between items-center">
                <span>1. New Vehicle VIN Photo</span>
                {newVinOcrIsMock && (
                  <span className="text-[10px] text-amber-400 bg-amber-950/40 border border-amber-900/60 px-2 py-0.5 rounded-full font-mono">Mock Mode Active</span>
                )}
              </label>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                {/* Photo Upload Area */}
                <div className="md:col-span-2 relative h-32 rounded-2xl border-2 border-dashed border-slate-700 hover:border-red-500/50 bg-slate-900/60 flex flex-col justify-center items-center cursor-pointer overflow-hidden transition-all duration-200 group">
                  {newVinPhoto ? (
                    <>
                      <img src={newVinPhoto} alt="New VIN preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                        <Camera className="w-6 h-6 text-slate-300" />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-500">
                      <Camera className="w-6 h-6" />
                      <span className="text-[10px] font-mono">CAPTURE VIN</span>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleNewVinPhotoChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  {loadingNewVinOcr && (
                    <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-1.5">
                      <RefreshCw className="w-5 h-5 text-red-400 animate-spin" />
                      <span className="text-[10px] text-red-400 font-mono">GEMINI OCR...</span>
                    </div>
                  )}
                </div>

                {/* Extracted Input */}
                <div className="md:col-span-3 space-y-2">
                  <div className="relative">
                    <input
                      type="text"
                      value={newVin}
                      onChange={(e) => setNewVin(e.target.value.toUpperCase())}
                      placeholder="Extracted VIN (Auto-filled)"
                      maxLength={17}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-mono tracking-widest text-slate-200 focus:outline-none focus:border-red-500 transition uppercase"
                    />
                    {newVin && (
                      <span className="absolute right-3 top-3 text-[10px] text-red-400 flex items-center gap-1 font-mono">
                        <Cpu className="w-3.5 h-3.5" /> OCR
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Verify the 17-character VIN. If Gemini misread, edit it to match the plate exactly.
                  </p>
                </div>
              </div>

              {/* Driver & Model Inputs for New Vehicle */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1.5 block">Driver Name</label>
                  <input
                    type="text"
                    value={newDriverName}
                    onChange={(e) => setNewDriverName(e.target.value)}
                    placeholder="e.g., Jane Doe"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-red-500 transition"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1.5 block">Vehicle Make & Model</label>
                  <input
                    type="text"
                    value={newVehicleModel}
                    onChange={(e) => setNewVehicleModel(e.target.value)}
                    placeholder="e.g., Toyota RAV4 2024"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-red-500 transition"
                  />
                </div>
              </div>
            </div>

            {/* New Plate Capture */}
            <div className="space-y-3 pt-2">
              <label className="text-sm font-semibold text-slate-300 flex justify-between items-center">
                <span>4. New Plate Photo (Optional)</span>
                {newPlateOcrIsMock && (
                  <span className="text-[10px] text-amber-400 bg-amber-950/40 border border-amber-900/60 px-2 py-0.5 rounded-full font-mono">Mock Mode Active</span>
                )}
              </label>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                {/* Photo Upload Area */}
                <div className="md:col-span-2 relative h-32 rounded-2xl border-2 border-dashed border-slate-700 hover:border-red-500/50 bg-slate-900/60 flex flex-col justify-center items-center cursor-pointer overflow-hidden transition-all duration-200 group">
                  {newPlatePhoto ? (
                    <>
                      <img src={newPlatePhoto} alt="New Plate preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                        <Camera className="w-6 h-6 text-slate-300" />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-500">
                      <Camera className="w-6 h-6" />
                      <span className="text-[10px] font-mono">CAPTURE PLATE</span>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleNewPlatePhotoChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  {loadingNewPlateOcr && (
                    <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-1.5">
                      <RefreshCw className="w-5 h-5 text-red-400 animate-spin" />
                      <span className="text-[10px] text-red-400 font-mono">GEMINI OCR...</span>
                    </div>
                  )}
                </div>

                {/* Extracted Input */}
                <div className="md:col-span-3 space-y-2">
                  <div className="relative">
                    <input
                      type="text"
                      value={extractedNewPlate}
                      onChange={(e) => setExtractedNewPlate(e.target.value.toUpperCase())}
                      placeholder="Extracted Plate (Auto-filled)"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm font-mono tracking-widest text-slate-200 focus:outline-none focus:border-red-500 transition uppercase"
                    />
                    {extractedNewPlate && (
                      <span className="absolute right-3 top-3 text-[10px] text-red-400 flex items-center gap-1 font-mono">
                        <Cpu className="w-3.5 h-3.5" /> OCR
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Verify the license plate number. Correct manually if needed.
                  </p>
                </div>
              </div>
            </div>

            {/* Summarized Checklist */}
            <div className="bg-slate-950/40 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold font-mono tracking-wide text-slate-400 uppercase">Verification Summary</h4>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Old Car VIN:</span>
                <span className="font-mono text-slate-200">{oldVin || '--'}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">GPS Tracker IMEI:</span>
                <span className="font-mono text-slate-200">{imei || '--'}</span>
              </div>
              <div className="flex justify-between text-xs border-t border-slate-800/80 pt-2">
                <span className="text-slate-400">New Car VIN:</span>
                <span className="font-mono text-red-400 font-bold">{newVin || '--'}</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-4 flex justify-between gap-4 border-t border-slate-800 mt-6 pb-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="border border-slate-700 hover:border-slate-600 text-slate-300 font-semibold px-5 py-3.5 rounded-xl transition"
              >
                Back
              </button>
              
              <button
                type="button"
                onClick={() => {
                  if (!isStep2Validated) {
                    handleWebhookValidateNewVehicle();
                  } else {
                    handleSubmit();
                  }
                }}
                disabled={!newVinFile || validatingNewVehicleWebhook || submitting}
                className={`font-bold flex-1 md:flex-none px-8 py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all ${
                  isStep2Validated
                    ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950 shadow-emerald-950/20'
                    : 'bg-red-500 hover:bg-red-600 text-slate-950 shadow-red-950/20'
                } disabled:bg-slate-800 disabled:text-slate-500`}
              >
                {validatingNewVehicleWebhook || submitting ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>{submitting ? 'SUBMITTING...' : 'EXTRACTING DATA...'}</span>
                  </>
                ) : (
                  <>
                    {!isStep2Validated ? <Cpu className="w-5 h-5" /> : <Database className="w-5 h-5" />}
                    <span>{!isStep2Validated ? 'Extract & Review' : 'Submit Swap Request'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Success Confirmation Screen */}
        {step === 3 && submissionSuccess && (
          <div className="space-y-6 text-center py-4 animate-in zoom-in-95 duration-300">
            <div className="inline-flex p-4 bg-red-950/40 border border-red-800/50 rounded-full text-red-400 mb-2">
              <CheckCircle2 className="w-12 h-12 animate-bounce" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-slate-100">Validation Passed</h2>
              <p className="text-sm text-slate-400 max-w-sm mx-auto">
                The old vehicle records match, and the new VIN was found in our master system records.
              </p>
            </div>

            <div className="bg-slate-950/50 border border-slate-800 rounded-2xl p-5 text-left max-w-sm mx-auto space-y-3 font-mono text-xs">
              <div className="text-center font-bold pb-2 border-b border-slate-800 text-slate-400">
                SWAP REQUEST DETAILS
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">REQUEST ID:</span>
                <span className="text-slate-300 select-all font-bold">{requestId?.substring(0, 8)}...</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">STATUS:</span>
                <span className="text-yellow-400 font-bold bg-yellow-950/40 border border-yellow-900/60 px-2 py-0.5 rounded-full text-[10px]">
                  Pending Admin Approval
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-900">
                <span className="text-slate-500">OLD CAR VIN:</span>
                <span className="text-slate-300">{oldVin}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">IMEI:</span>
                <span className="text-slate-300">{imei}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">NEW CAR VIN:</span>
                <span className="text-red-400 font-bold">{newVin}</span>
              </div>
            </div>

            <div className="pt-6 flex flex-col gap-3 max-w-sm mx-auto">
              <button
                type="button"
                onClick={resetForm}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3.5 rounded-xl transition"
              >
                Start New GPS Swap
              </button>
              <Link
                href="/"
                className="text-slate-400 hover:text-slate-200 text-xs font-semibold underline underline-offset-4"
              >
                Return to Dashboard Hub
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Footer / Instructions */}
      <div className="w-full max-w-lg mt-6 bg-slate-900/20 border border-slate-800/40 rounded-2xl p-5 space-y-3">
        <h3 className="text-xs font-bold tracking-wider text-slate-400 font-mono flex items-center gap-1.5 uppercase">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Technician Field Notice
        </h3>
        <ul className="text-[11px] text-slate-500 space-y-1.5 list-disc list-inside leading-relaxed">
          <li>Ensure you capture VIN photos in direct light, avoiding shadows and glare.</li>
          <li>For IMEI labels, get close-up focus on the barcode numbers.</li>
          <li>Wait for Gemini AI to complete reading before editing inputs.</li>
          <li>Submit will fail if the new VIN is not matching records uploaded by Admin.</li>
        </ul>
      </div>
      </>
      )}
    </main>
  );
}
