import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import * as dotenv from "dotenv";
import { hash } from "@node-rs/argon2";

dotenv.config({ path: ".env.local" });

const connectionString = process.env.DATABASE_URL!.replace("&channel_binding=require", "").replace("?channel_binding=require&", "?").replace("?channel_binding=require", "");
const client = postgres(connectionString, { ssl: "require" });
const db = drizzle(client, { schema });

// ... baaki seed code ...

async function main() {
  console.log("Seeding database...");

  // Clear existing data (Order matters due to foreign keys)
  await db.delete(schema.bookingAddOns);
  await db.delete(schema.payments);
  await db.delete(schema.bookings);
  await db.delete(schema.addOns);
  await db.delete(schema.services);
  await db.delete(schema.sessions); // Added sessions clear
  await db.delete(schema.users);

  // Insert Services (Prices in cents: $100 = 10000)
  await db.insert(schema.services).values([
    {
      title: "Music Recording",
      description: "High-quality music recording with professional engineers and top-tier equipment.",
      price: 10000,
      imageUrl: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=1000&auto=format&fit=crop",
      features: ["Vocal Recording", "Instrument Recording", "Mixing & Mastering"],
    },
    {
      title: "Podcast Recording",
      description: "Record your podcast in a professional studio with excellent audio and video quality.",
      price: 8000,
      imageUrl: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?q=80&w=1000&auto=format&fit=crop",
      features: ["Multi-Camera Setup", "Professional Audio", "Editing & Post Production"],
    },
    {
      title: "Studio Booking",
      description: "Book our studio for your creative projects, meetings, or live sessions.",
      price: 7500,
      imageUrl: "https://images.unsplash.com/photo-1516280440502-8641e5c26c18?q=80&w=1000&auto=format&fit=crop",
      features: ["Flexible Time Slots", "Various Room Options", "Add-on Services"],
    },
    {
      title: "Audio Production",
      description: "Take your sound to the next level with our production services.",
      price: 12000,
      imageUrl: "https://images.unsplash.com/photo-1612480407014-4d5c567e3445?q=80&w=1000&auto=format&fit=crop",
      features: ["Editing & Cleanup", "Mixing & Mastering", "Sound Design"],
    },
  ]);

  // Insert Add-ons
  await db.insert(schema.addOns).values([
    { title: "Additional Audio Engineer", price: 5000 },
    { title: "Video Recording Setup", price: 7500 },
    { title: "Mixing & Mastering Service", price: 12000 },
  ]);

  // ─── NEW: Seed Staff & Admin Users ───────────────────────────────
  console.log("Creating Admin and Staff users...");
  const passwordHash = await hash("password123");

  await db.insert(schema.users).values([
    {
      email: "admin@dhk.com",
      firstName: "Admin",
      lastName: "User",
      role: "admin",
      passwordHash,
    },
    {
      email: "staff@dhk.com",
      firstName: "Alex",
      lastName: "Carter",
      role: "staff",
      passwordHash,
    }
  ]);

  console.log("Database seeded successfully!");
  console.log("Admin Login: admin@dhk.com / password123");
  console.log("Staff Login: staff@dhk.com / password123");
  
  process.exit(0);
}

main().catch((err) => {
  console.error("Error seeding database:", err);
  process.exit(1);
});