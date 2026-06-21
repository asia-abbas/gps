'use client';

import React, { useState } from 'react';
import { trpc } from './_trpc/client';
import { useRouter } from 'next/navigation';
import { Car, Lock, User, KeyRound, AlertCircle, RefreshCw } from 'lucide-react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const router = useRouter();
  const loginMutation = trpc.auth.login.useMutation();
  const bootstrapMutation = trpc.auth.bootstrap.useMutation();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const result = await loginMutation.mutateAsync({ username, password });
      if (result.success) {
        if (result.role === 'TECHNICIAN') window.location.href = '/technician';
        if (result.role === 'ADMIN') window.location.href = '/admin';
        if (result.role === 'DX') window.location.href = '/dx';
        if (result.role === 'SYSTEM_MONITOR') window.location.href = '/monitor';
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed. Check credentials.');
    }
  };

  const handleBootstrap = async () => {
    try {
      const res = await bootstrapMutation.mutateAsync();
      alert(res.message);
    } catch (err: any) {
      alert(err.message || 'Bootstrap failed');
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-toyota-500/10 rounded-full blur-[100px] -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-toyota-500/5 rounded-full blur-[100px] -z-10" />

      <div className="w-full max-w-md">
        <div className="mx-auto w-fit inline-flex items-center gap-2 px-3 py-1 border border-toyota-500/30 bg-toyota-950/30 text-toyota-400 rounded-full text-xs font-mono font-bold tracking-wider uppercase mb-8">
          <span className="w-2 h-2 rounded-full bg-toyota-400 animate-pulse" />
          System Operational
        </div>

        <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl shadow-2xl relative">
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 p-3 bg-slate-950 border border-slate-800 rounded-2xl shadow-xl">
            <Car className="w-8 h-8 text-toyota-500" />
          </div>

          <div className="text-center mt-6 mb-8">
            <h1 className="text-2xl font-bold text-slate-100">SwapTrack Login</h1>
            <p className="text-sm text-slate-400 mt-2">Enter your credentials to access the GPS Swap Management portal.</p>
          </div>

          {errorMsg && (
            <div className="mb-6 bg-red-950/50 border border-red-900/60 text-red-400 text-xs px-4 py-3 rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <User className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input 
                type="text" 
                placeholder="Username" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full bg-slate-950/50 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 focus:outline-none focus:border-toyota-500/50 focus:ring-1 focus:ring-toyota-500/50 transition-all placeholder:text-slate-600"
              />
            </div>
            
            <div className="relative">
              <KeyRound className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input 
                type="password" 
                placeholder="Password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-slate-950/50 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 focus:outline-none focus:border-toyota-500/50 focus:ring-1 focus:ring-toyota-500/50 transition-all placeholder:text-slate-600"
              />
            </div>

            <button 
              type="submit" 
              disabled={loginMutation.isLoading}
              className="w-full mt-4 bg-toyota-500 hover:bg-toyota-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loginMutation.isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  AUTHENTICATING...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  SECURE LOGIN
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-800 text-center">
            <button 
              onClick={handleBootstrap}
              disabled={bootstrapMutation.isLoading}
              className="text-[10px] text-slate-500 hover:text-toyota-400 font-mono tracking-wider transition-colors uppercase"
            >
              Initialize Admin System
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
