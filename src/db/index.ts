import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Safe check: Agar DATABASE_URL nahi mila to khali string use karein
const dbUrl = process.env.DATABASE_URL || "";

// URL se channel_binding parameter hata dein
const connectionString = dbUrl
  .replace("&channel_binding=require", "")
  .replace("?channel_binding=require&", "?")
  .replace("?channel_binding=require", "");

const client = postgres(connectionString, { 
  prepare: false,
  ssl: "require",
});

export const db = drizzle(client, { schema });