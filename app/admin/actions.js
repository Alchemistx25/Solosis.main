'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const EMAIL_PATTERN = /^[^\s@]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

// Every action re-checks admin status server-side. RLS would already reject a
// non-admin's write, but checking here turns a silent zero-row update into a
// clear error, and keeps the rule visible at the call site.
async function requireAdmin() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  if (!claims?.sub) return { error: 'You are not signed in.' };

  const { data: isAdmin, error } = await supabase.rpc('is_admin');
  if (error) return { error: `Could not verify admin access: ${error.message}` };
  if (!isAdmin) return { error: 'That account does not have admin access.' };

  return { supabase, claims };
}

// Returning to a bare /admin would silently throw you back to the "All" view
// every time you handled something from the "Not handled" list.
function back(error, filter) {
  const params = new URLSearchParams();
  if (filter === 'unhandled') params.set('filter', filter);
  if (error) params.set('error', error);
  const query = params.toString();
  redirect(query ? `/admin?${query}` : '/admin');
}

function currentFilter(formData) {
  return String(formData.get('filter') || '') === 'unhandled' ? 'unhandled' : undefined;
}

export async function setHandled(formData) {
  const filter = currentFilter(formData);
  const gate = await requireAdmin();
  if (gate.error) back(gate.error, filter);

  const id = String(formData.get('id') || '');
  const handled = String(formData.get('handled') || '') === 'true';
  if (!id) back('Missing message id.', filter);

  const { error } = await gate.supabase
    .from('messages')
    .update({
      handled_at: handled ? new Date().toISOString() : null,
      handled_by: handled ? gate.claims.email ?? null : null,
    })
    .eq('id', id);

  if (error) back(`Could not update the message: ${error.message}`, filter);

  revalidatePath('/admin');
  back(undefined, filter);
}

export async function addAdmin(formData) {
  const filter = currentFilter(formData);
  const gate = await requireAdmin();
  if (gate.error) back(gate.error, filter);

  const email = String(formData.get('email') || '')
    .trim()
    .toLowerCase();

  if (!email || !EMAIL_PATTERN.test(email)) back('Enter a valid email address.', filter);

  const { error } = await gate.supabase
    .from('admins')
    .upsert({ email, added_by: gate.claims.email ?? null }, { onConflict: 'email' });

  if (error) back(`Could not add the admin: ${error.message}`, filter);

  revalidatePath('/admin');
  back(undefined, filter);
}

export async function removeAdmin(formData) {
  const filter = currentFilter(formData);
  const gate = await requireAdmin();
  if (gate.error) back(gate.error, filter);

  // Deleted by the exact value the row holds. Lowercasing it first meant that
  // a row added outside the app with capitals in it -- straight from the
  // Supabase dashboard, say -- could be listed here but never removed, because
  // the delete matched nothing. Comparison against the signed-in address is
  // still case-insensitive, which is the part that actually needs to be.
  const stored = String(formData.get('email') || '').trim();
  const email = stored.toLowerCase();
  const self = (gate.claims.email || '').toLowerCase();

  if (!stored) back('Missing email address.', filter);

  // Lockout guards. Removing yourself, or the last admin, would leave the
  // panel unreachable and force a trip to the SQL editor to recover.
  if (email === self) {
    back('You cannot remove your own admin access. Ask another admin to do it.', filter);
  }

  const { count, error: countError } = await gate.supabase
    .from('admins')
    .select('email', { count: 'exact', head: true });

  if (countError) back(`Could not check the admin list: ${countError.message}`, filter);
  if ((count ?? 0) <= 1) {
    back('This is the only admin account. Add another before removing it.', filter);
  }

  const { error } = await gate.supabase.from('admins').delete().eq('email', stored);
  if (error) back(`Could not remove the admin: ${error.message}`, filter);

  revalidatePath('/admin');
  back(undefined, filter);
}
