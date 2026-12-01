import postgres from 'postgres';
import { hash } from '@node-rs/argon2';
import { randomUUID } from 'crypto';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("❌ DATABASE_URL is missing in .env file!");
  process.exit(1);
}

async function createAdmin() {
  console.log("Connecting to DB...");
  
  // 🔥 Yahan ! laga diya gaya hai taake TypeScript ka error khatam ho jaye
  const sql = postgres(DATABASE_URL!, { ssl: "require", prepare: false });

  try {
    const email = "admin@dhk.com"; 
    const password = "admin123456";
    
    // Argon2 use ho raha hai taake login ke sath match kare
    const passwordHash = await hash(password);

    await sql`
      INSERT INTO users (id, email, first_name, last_name, role, password_hash, created_at)
      VALUES (${randomUUID()}, ${email}, 'Admin', 'User', 'admin', ${passwordHash}, NOW())
      ON CONFLICT (email) DO UPDATE SET password_hash = ${passwordHash}
    `;

    console.log(`✅ Admin ready! Email: ${email}, Password: ${password}`);
  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    await sql.end();
  }
}

createAdmin();