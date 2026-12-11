import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/database';

dotenv.config();

/**
 * Replaces the wrong public contact number with the correct one wherever it
 * lives in the database: Settings (WhatsApp support number + announcement
 * messages), Warehouse contact phones, and admin/superadmin user phones.
 * Customer order phones are historical records and are NOT touched.
 *
 * Dry-run by default (prints matches). Apply with: --apply
 *   npx tsx src/scripts/fixContactNumber.ts --apply
 * On Render: node dist/scripts/fixContactNumber.js --apply
 */
const WRONG = '8217643370';
const CORRECT = '8217643770';
const APPLY = process.argv.includes('--apply');

function fixValue(v: string): string {
  return v
    .replaceAll(WRONG, CORRECT)
    .replace(/82176[\s-]43370/g, '82176 43770');
}

function hasWrong(v?: string | null): boolean {
  if (!v) return false;
  return (v || '').replace(/\D/g, '').includes(WRONG);
}

async function main() {
  await connectDatabase();
  const db = mongoose.connection.db!;
  let changes = 0;

  // Settings singleton
  const settings = await db.collection('settings').findOne({});
  if (settings) {
    const updates: Record<string, string> = {};
    const anns: string[] = settings.storefront?.announcements || [];
    const fixedAnns = anns.map((a) => fixValue(a));
    if (fixedAnns.some((a, i) => a !== anns[i])) {
      updates['storefront.announcements'] = fixedAnns as any;
      console.log('settings announcements: would fix', fixedAnns.filter((a, i) => a !== anns[i]).length, 'message(s)');
    }
    const sup = settings.whatsapp?.supportNumber || '';
    if (hasWrong(sup)) {
      updates['whatsapp.supportNumber'] = fixValue(sup);
      console.log('settings whatsapp.supportNumber: would fix', sup, '->', fixValue(sup));
    }
    if (Object.keys(updates).length && APPLY) {
      await db.collection('settings').updateOne({ _id: settings._id }, { $set: updates });
    }
    if (Object.keys(updates).length) changes++;
  }

  // Warehouses (contact.phone)
  const whs = await db.collection('warehouses').find({}).toArray();
  for (const w of whs) {
    const phone = w.contact?.phone || '';
    if (hasWrong(phone)) {
      console.log(`warehouse "${w.name || w._id}": would fix contact.phone ${phone} -> ${fixValue(phone)}`);
      if (APPLY) await db.collection('warehouses').updateOne({ _id: w._id }, { $set: { 'contact.phone': fixValue(phone) } });
      changes++;
    }
  }

  // Admin/superadmin users only (their phone is the public contact on file)
  const admins = await db.collection('users').find({ role: { $in: ['admin', 'superadmin'] } }).toArray();
  for (const u of admins) {
    if (hasWrong(u.phone)) {
      console.log(`admin user ${u.email}: would fix phone ${u.phone} -> ${fixValue(u.phone)}`);
      if (APPLY) await db.collection('users').updateOne({ _id: u._id }, { $set: { phone: fixValue(u.phone) } });
      changes++;
    }
  }

  console.log(APPLY ? `Done. Records updated: ${changes}` : `Dry run. Records that would change: ${changes}. Re-run with --apply to write.`);
  await mongoose.disconnect();
  process.exit(0);
}

main().catch(async (e) => { console.error(e); try { await mongoose.disconnect(); } catch {} process.exit(1); });
