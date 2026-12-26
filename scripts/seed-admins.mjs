// Seeds ADMIN_EMAILS into the admins table.
//
// Run once after setting up the database, and again whenever you need to
// restore access. Day-to-day admin changes belong in /admin.
//
//   npm run seed:admins
//
// This is the only place the service role key is used. It bypasses RLS
// completely, which is exactly why it lives in a script you run by hand and
// never in application code.

import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmails = process.env.ADMIN_EMAILS;

function fail(message) {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

if (!url) fail('NEXT_PUBLIC_SUPABASE_URL is not set.');
if (!serviceRoleKey) fail('SUPABASE_SERVICE_ROLE_KEY is not set.');
if (!adminEmails) fail('ADMIN_EMAILS is not set. Add a comma-separated list to .env.local.');

const emails = [
  ...new Set(
    adminEmails
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  ),
];

if (emails.length === 0) fail('ADMIN_EMAILS contained no usable addresses.');

const invalid = emails.filter((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
if (invalid.length > 0) fail(`Not valid email addresses: ${invalid.join(', ')}`);

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data, error } = await supabase
  .from('admins')
  .upsert(
    emails.map((email) => ({ email, added_by: 'seed-admins script' })),
    { onConflict: 'email', ignoreDuplicates: true },
  )
  .select('email');

if (error) fail(`Seeding failed: ${error.message}`);

console.log(`\n  Seeded ${emails.length} admin address(es):`);
for (const email of emails) console.log(`    - ${email}`);
if (data && data.length < emails.length) {
  console.log('\n  (Addresses already present were left unchanged.)');
}
console.log('\n  Manage admins from /admin from now on.\n');
