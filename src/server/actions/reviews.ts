"use server";
import { db } from "@/db";
import { bookings, engineerReviews, users } from "@/db/schema";
import { and, eq, desc, sql } from "drizzle-orm";
import { z } from "zod";
import { validateSession } from "@/lib/auth";
import { authorizeBookingAccess } from "@/lib/booking-access";
import { revalidatePath } from "next/cache";
const uuid = z.string().uuid();
export async function submitReviewAction(input: unknown) {
  const parsed = z.object({bookingId:uuid,rating:z.number().int().min(1).max(5),comment:z.string().trim().min(10).max(1000)}).safeParse(input);
  if (!parsed.success) return {success:false,error:"Enter a rating and 10–1000 characters of feedback."};
  const {bookingId,rating,comment}=parsed.data;
  const {user}=await validateSession();
  if (user && user.role !== "customer") return {success:false,error:"Use your customer account or verified guest booking."};
  if (!(await authorizeBookingAccess(bookingId)).authorized) return {success:false,error:"Verify your booking first."};
  return db.transaction(async tx=>{
    const [b]=await tx.select().from(bookings).where(eq(bookings.id,bookingId)).for("update");
    if (!b || b.status!=="completed" || !b.engineerId || b.depositPaid<=0) return {success:false,error:"Only completed paid engineer bookings can be reviewed."};
    const inserted=await tx.insert(engineerReviews).values({bookingId,engineerId:b.engineerId,rating,comment}).onConflictDoNothing().returning({id:engineerReviews.bookingId});
    return inserted.length ? {success:true,error:""} : {success:false,error:"A review already exists for this booking."};
  });
}
export async function publicReviewsAction(engineerId:string) {
  if (!uuid.safeParse(engineerId).success) return {average:0,count:0,reviews:[]};
  const filter=and(eq(engineerReviews.engineerId,engineerId),eq(engineerReviews.status,"approved"));
  const [stats]=await db.select({average:sql<number>`coalesce(avg(${engineerReviews.rating}),0)::float8`,count:sql<number>`count(*)::int`}).from(engineerReviews).where(filter);
  const reviews=await db.select({id:engineerReviews.bookingId,rating:engineerReviews.rating,comment:engineerReviews.comment}).from(engineerReviews).where(filter).orderBy(desc(engineerReviews.createdAt)).limit(20);
  return {average:stats?.average??0,count:stats?.count??0,reviews:reviews.map(({rating,comment},i)=>({id:i,rating,comment}))};
}
export async function adminReviewsAction() {
  if ((await validateSession()).user?.role!=="admin") throw new Error("Unauthorized");
  return db.select({id:engineerReviews.bookingId,rating:engineerReviews.rating,comment:engineerReviews.comment,status:engineerReviews.status,firstName:users.firstName,lastName:users.lastName}).from(engineerReviews).innerJoin(users,eq(users.id,engineerReviews.engineerId)).orderBy(desc(engineerReviews.createdAt)).limit(200);
}
export async function moderateReviewAction(id:string,status:string) {
  if ((await validateSession()).user?.role!=="admin") throw new Error("Unauthorized");
  if (!uuid.safeParse(id).success || !["approved","rejected","pending"].includes(status)) throw new Error("Invalid review update");
  await db.update(engineerReviews).set({status}).where(eq(engineerReviews.bookingId,id));
  revalidatePath("/engineers"); revalidatePath("/booking"); revalidatePath("/admin/reviews");
}
