import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

async function main() {
  const { connectDatabase } = await import('../config/database');
  const { syncMedia } = await import('../services/mediaService');
  await connectDatabase();
  const result = await syncMedia();
  console.log('Media sync complete:', result);
  await mongoose.disconnect();
  process.exit(0);
}

main().catch(async (e) => {
  console.error(e);
  try { await mongoose.disconnect(); } catch { /* ignore */ }
  process.exit(1);
});
