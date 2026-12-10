"use server";
import { db } from "@/db";
import { bookings, payments, users, services } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { validateSession } from "@/lib/auth";
export async function getReportsDataAction(){
 const {user}=await validateSession();if(user?.role!=="admin")throw new Error("Unauthorized");
 const [rows,ledger]=await db.transaction(async tx=>{const rows=await tx.select({booking:{id:bookings.id,referenceCode:bookings.referenceCode,date:bookings.date,status:bookings.status,totalPrice:bookings.totalPrice,depositPaid:bookings.depositPaid,studioShare:bookings.studioShare,engineerShare:bookings.engineerShare,addOnShare:bookings.addOnShare,pricingEngineerId:bookings.pricingEngineerId,engineerId:bookings.engineerId},customer:{id:users.id,firstName:users.firstName,lastName:users.lastName},service:{title:services.title}}).from(bookings).innerJoin(users,eq(bookings.customerId,users.id)).innerJoin(services,eq(bookings.serviceId,services.id)).orderBy(desc(bookings.createdAt));const ledger=await tx.select({bookingId:payments.bookingId,amount:payments.amount,status:payments.status,createdAt:payments.createdAt}).from(payments);return [rows,ledger] as const;},{isolationLevel:"repeatable read",accessMode:"read only"});
 const totals=new Map<string,{paid:number;refunded:number}>();
 const months=new Map<string,number>();const now=new Date();for(let i=5;i>=0;i--){const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i,1));months.set(d.toISOString().slice(0,7),0);}
 for(const p of ledger){const t=totals.get(p.bookingId)||{paid:0,refunded:0};if(p.status==="paid") {t.paid+=p.amount;const k=p.createdAt.toISOString().slice(0,7);if(months.has(k))months.set(k,months.get(k)!+p.amount);}if(p.status==="refunded")t.refunded+=p.amount;totals.set(p.bookingId,t);}
 const reportRows=rows.map(r=>{const t=totals.get(r.booking.id)||{paid:0,refunded:0};return {...r,netPaid:t.paid,refunded:t.refunded,outstanding:["confirmed","completed"].includes(r.booking.status)?Math.max(0,r.booking.totalPrice-t.paid):0};});
 const eligible=reportRows.filter(r=>["confirmed","completed"].includes(r.booking.status));
 const allocated=eligible.filter(r=>r.booking.studioShare!==null&&r.booking.engineerShare!==null&&r.booking.addOnShare!==null&&r.booking.studioShare+r.booking.engineerShare+r.booking.addOnShare===r.booking.totalPrice);
 const split={studio:allocated.reduce((s,r)=>s+(r.booking.studioShare??0),0),engineer:allocated.reduce((s,r)=>s+(r.booking.engineerShare??0),0),addons:allocated.reduce((s,r)=>s+(r.booking.addOnShare??0),0),unallocated:eligible.length-allocated.length,reassigned:allocated.filter(r=>r.booking.pricingEngineerId!==r.booking.engineerId).length};
 const sum=(f:(r:typeof reportRows[number])=>number)=>reportRows.reduce((s,r)=>s+f(r),0);
 return {bookings:reportRows,split,stats:{totalRevenue:sum(r=>r.netPaid),refunded:sum(r=>r.refunded),totalBookingValue:sum(r=>["confirmed","completed"].includes(r.booking.status)?r.booking.totalPrice:0),outstanding:sum(r=>r.outstanding),totalBookings:rows.length,confirmedBookings:rows.filter(r=>r.booking.status==="confirmed").length,unmatchedDeposits:rows.filter(r=>r.booking.depositPaid!==(totals.get(r.booking.id)?.paid||0)+(totals.get(r.booking.id)?.refunded||0)).length},chartData:Array.from(months,([name,amount])=>({name,revenue:amount/100}))};
}