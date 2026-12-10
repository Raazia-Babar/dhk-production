'use client';
import { useState } from 'react';
import { upload } from '@vercel/blob/client';
import { Input } from '@/components/ui/input';

export default function PortfolioUploadField({name,label,initialValue,image=false,onBusy}:{name:string;label:string;initialValue:string;image?:boolean;onBusy:(busy:boolean)=>void}) {
 const [value,setValue]=useState(initialValue); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 async function choose(file:File){
  const ext=file.name.split('.').pop()?.toLowerCase()??'';
  const isImage=['jpg','jpeg','png','webp'].includes(ext);
  if (!(isImage||(!image&&['mp3','wav','m4a','pdf'].includes(ext)))||file.size>(isImage?5:ext==='pdf'?10:25)*1024*1024){setError('Unsupported file or file too large.');return;}
  setBusy(true);onBusy(true);setError('');
  try {const blob=await upload(`staff/${image?'image':'sample'}/${crypto.randomUUID()}.${ext}`,file,{access:'public',handleUploadUrl:'/api/staff/portfolio-upload',contentType:file.type||undefined});setValue(blob.url);}
  catch {setError('Upload failed. Check storage configuration and file type.');}
  finally {setBusy(false);onBusy(false);}
 }
 return <div className="space-y-2 border rounded p-3"><label className="block">{label}<Input name={name} value={value} onChange={e=>setValue(e.target.value)} placeholder="Paste HTTPS URL" disabled={busy}/></label><p className="text-sm text-gray-400">Or upload from your computer (public file)</p><input aria-label={`Upload ${label}`} type="file" accept={image?'.jpg,.jpeg,.png,.webp':'.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.pdf'} disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void choose(file);e.target.value='';}}/>{busy&&<p>Uploading...</p>}{error&&<p role="alert">{error}</p>}{value&&<button type="button" disabled={busy} onClick={()=>setValue('')} className="underline text-sm">Remove link</button>}</div>;
}
