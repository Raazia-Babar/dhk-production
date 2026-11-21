import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// URL se channel_binding parameter hata dein
const connectionString = process.env.DATABASE_URL!.replace("&channel_binding=require", "").replace("?channel_binding=require&", "?").replace("?channel_binding=require", "");

const client = postgres(connectionString, { 
  prepare: false,
  ssl: "require",
});
export const db = drizzle(client, { schema });