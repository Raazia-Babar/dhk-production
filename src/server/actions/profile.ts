"use server";
import { db } from "@/db";
import { users, engineerServices, services } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { validateSession } from "@/lib/auth";
import { z } from "zod";
const schema = z.object({bio:z.string().trim().max(3000),imageUrl:z.string().trim().max(2048).refine(v=>!v || (/^\/(?!\/)/.test(v) && !v.includes("\\")) || /^https:\/\//i.test(v)),staffCategory:z.enum(["music","podcast"]),specialization:z.string().trim().max(300),portfolioLinks:z.array(z.string().url().max(2048).refine(v=>v.startsWith("https://"))).max(3)});
function refresh(){for(const path of ["/staff/profile","/engineers","/booking","/admin/staff"]) revalidatePath(path);}
export async function updateMyProfileAction(formData:FormData){
 const {user}=await validateSession(); if(user?.role!=="staff") return {success:false,error:"Unauthorized."};
 const parsed=schema.safeParse({bio:formData.get("bio")??"",imageUrl:formData.get("imageUrl")??"",staffCategory:formData.get("staffCategory"),specialization:formData.get("specialization")??"",portfolioLinks:[1,2,3].map(i=>String(formData.get(`portfolio${i}`)??"").trim()).filter(Boolean)});
 if(!parsed.success)return {success:false,error:parsed.error.issues[0]?.message??"Invalid profile."};
 await db.update(users).set(parsed.data).where(and(eq(users.id,user.id),eq(users.role,"staff"))); refresh(); return {success:true};
}
export async function getMyProfileAction(){
 const {user}=await validateSession(); if(user?.role!=="staff")return null;
 const [profile]=await db.select({id:users.id,firstName:users.firstName,lastName:users.lastName,bio:users.bio,imageUrl:users.imageUrl,staffCategory:users.staffCategory,specialization:users.specialization,portfolioLinks:users.portfolioLinks}).from(users).where(eq(users.id,user.id));
 const rates=await db.select({id:engineerServices.id,title:services.title,hourlyRate:engineerServices.hourlyRate}).from(engineerServices).innerJoin(services,eq(services.id,engineerServices.serviceId)).where(and(eq(engineerServices.engineerId,user.id),eq(engineerServices.isActive,true),eq(services.isActive,true)));
 return profile?{...profile,rates}:null;
}
export async function updateMyRateAction(id:string,hourlyRate:number){
 const {user}=await validateSession(); if(user?.role!=="staff")return {success:false,error:"Unauthorized."};
 if(!z.string().uuid().safeParse(id).success||!z.number().int().min(2000).max(5000).safeParse(hourlyRate).success)return {success:false,error:"Invalid rate."};
 const rows=await db.update(engineerServices).set({hourlyRate}).where(and(eq(engineerServices.id,id),eq(engineerServices.engineerId,user.id),eq(engineerServices.isActive,true))).returning({id:engineerServices.id});
 if(!rows.length)return {success:false,error:"Assignment not found."}; refresh();return {success:true};
}
