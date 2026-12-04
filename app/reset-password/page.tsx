"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import "../login/login-premium.css";

export default function ResetPasswordPage() {
  const [password,setPassword]=useState(""); const [confirm,setConfirm]=useState("");
  const [checking,setChecking]=useState(true); const [ready,setReady]=useState(false);
  const [loading,setLoading]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState("");

  useEffect(()=>{ let active=true; (async()=>{
    const {data,error}=await createClient().auth.getSession();
    if(!active)return;
    if(error || !data.session) setError("This reset link is invalid or has expired. Please request a new one.");
    else setReady(true);
    setChecking(false);
  })(); return ()=>{active=false;}; },[]);

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault(); setError(""); setMessage("");
    if(password.length<8){setError("Use a password with at least 8 characters.");return;}
    if(password!==confirm){setError("The passwords do not match.");return;}
    setLoading(true);
    try{
      const supabase=createClient(); const {error}=await supabase.auth.updateUser({password});
      if(error)throw error;
      await supabase.auth.signOut();
      setReady(false); setPassword(""); setConfirm("");
      setMessage("Your password has been updated. You can now sign in with your new password.");
    }catch(e){setError(e instanceof Error?e.message:"Unable to update your password. Please request a new reset link.");}
    finally{setLoading(false);}
  }

  return <main className="auth-recovery-page"><section className="auth-recovery-card">
    <div className="login-card-icon"><LockKeyhole size={21}/></div>
    <p className="login-eyebrow">ACCOUNT SECURITY</p><h1>Set a new password.</h1>
    <p className="auth-recovery-intro">Choose a new password for your SCI4O Connect account.</p>
    {checking ? <div className="auth-recovery-message"><LoaderCircle size={16} className="animate-spin"/> Verifying your reset link...</div> : <>
      {message&&<div className="auth-recovery-message" role="status">{message}</div>}
      {error&&<div className="auth-recovery-error" role="alert">{error}</div>}
      {ready&&<form onSubmit={submit} className="auth-recovery-form">
        <div className="auth-recovery-field"><label htmlFor="new-password">New password</label><input id="new-password" type="password" minLength={8} required autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} /></div>
        <div className="auth-recovery-field"><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" minLength={8} required autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} /></div>
        <button className="auth-recovery-submit" disabled={loading}>{loading?<><LoaderCircle size={17} className="animate-spin"/> Updating...</>:"Update password"}</button>
      </form>}
    </>}
    <Link href="/login" className="auth-recovery-back"><ArrowLeft size={14}/> Back to sign in</Link>
  </section><p className="login-footer">SCI4O Connect · KUHeS Science for All</p></main>;
}
