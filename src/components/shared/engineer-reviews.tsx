"use client";
import {useEffect,useState} from "react";
import {publicReviewsAction,submitReviewAction} from "@/server/actions/reviews";
export function EngineerReviews({engineerId}:{engineerId:string}) {
 const [data,setData]=useState<Awaited<ReturnType<typeof publicReviewsAction>>|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{let active=true;setData(null);setError(false);publicReviewsAction(engineerId).then(d=>{if(active)setData(d)}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[engineerId]);
 return <div className="space-y-2 mt-3 text-sm"><h3 className="font-semibold text-studio-gold">Customer reviews</h3>{error?<p>Reviews unavailable.</p>:!data?<p>Loading reviews…</p>:<><p>{data.count?`★ ${data.average.toFixed(1)} / 5 (${data.count} reviews)`:"No reviews yet"}</p>{data.reviews.map(r=><div key={r.id} className="border border-white/10 rounded p-2"><p className="text-studio-gold">{"★".repeat(r.rating)}{"☆".repeat(5-r.rating)}</p><p className="whitespace-pre-wrap break-words">{r.comment}</p></div>)}</>}</div>;
}
export function ReviewForm({bookingId}:{bookingId:string}) {
 const [rating,setRating]=useState(5),[comment,setComment]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[sent,setSent]=useState(false);
 return <form className="border border-white/10 rounded-lg p-4 space-y-3 mt-4" onSubmit={async e=>{e.preventDefault();setBusy(true);try{const r=await submitReviewAction({bookingId,rating,comment});setSent(r.success);setMessage(r.success?"Review submitted for approval.":r.error)}catch{setMessage("Unable to submit review.")}finally{setBusy(false)}}}><h3 className="font-semibold">Review your engineer</h3><label className="block">Rating <select className="bg-studio-dark border rounded p-2" value={rating} onChange={e=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label><textarea className="w-full bg-studio-dark border rounded p-2" aria-label="Review feedback" required minLength={10} maxLength={1000} value={comment} onChange={e=>setComment(e.target.value)}/><button type="submit" disabled={busy||sent} className="bg-studio-gold text-black rounded px-4 py-2 disabled:opacity-50">{busy?"Submitting…":"Submit review"}</button><p role="status">{message}</p></form>;
}
