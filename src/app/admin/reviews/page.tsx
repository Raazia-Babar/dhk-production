"use client";
import {useEffect,useState} from "react";
import {DashboardLayout} from "@/components/shared/dashboard-layout";
import {adminReviewsAction,moderateReviewAction} from "@/server/actions/reviews";
export default function ReviewsPage(){
 const [rows,setRows]=useState<Awaited<ReturnType<typeof adminReviewsAction>>>([]),[error,setError]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 async function load(){try{setRows(await adminReviewsAction());setError("")}catch{setError("Unable to load reviews.")}finally{setLoading(false)}}
 useEffect(()=>{void load()},[]);
 return <DashboardLayout role="admin"><div className="space-y-4"><h1 className="text-3xl font-bold">Customer Reviews</h1><p>Approve reviews before public display. Showing up to 200 recent reviews.</p>{error&&<p role="alert">{error}</p>}{loading?<p>Loading…</p>:!rows.length?<p>No reviews yet.</p>:rows.map(r=><article key={r.id} className="border border-white/10 rounded-lg p-4 space-y-2"><h2 className="font-semibold">{r.firstName} {r.lastName} — {r.rating}/5</h2><p className="whitespace-pre-wrap break-words">{r.comment}</p><p>Status: {r.status}</p><div className="flex gap-2 flex-wrap">{["approved","rejected","pending"].map(status=><button key={status} disabled={busy||r.status===status} className="border rounded px-3 py-2 disabled:opacity-50" onClick={async()=>{setBusy(true);try{await moderateReviewAction(r.id,status);await load()}catch{setError("Unable to update review.")}finally{setBusy(false)}}}>{status}</button>)}</div></article>)}</div></DashboardLayout>;
}
