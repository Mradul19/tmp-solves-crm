/**
 * Optional helper script to create matching demo users inside Supabase Auth (`auth.users`)
 * and link their UUIDs to `public.users.auth_user_id`.
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/sync-supabase-auth.mjs
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const defaultPassword = process.env.DEMO_USER_PASSWORD || 'TmpSolves!2026';

if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const sb = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: users, error } = await sb.from('users').select('id, email, name, role');
if (error) {
  console.error('Failed to read public.users (make sure schema.sql is applied and seeded):', error.message);
  process.exit(1);
}

const { data: listData } = await sb.auth.admin.listUsers({ perPage: 200 });
const existingByEmail = new Map((listData?.users || []).map((u) => [u.email?.toLowerCase(), u]));

for (const u of users || []) {
  const email = u.email.toLowerCase();
  let authUser = existingByEmail.get(email);

  if (!authUser) {
    const { data, error: createErr } = await sb.auth.admin.createUser({
      email,
      password: defaultPassword,
      email_confirm: true,
      app_metadata: { role: u.role, crm_user_id: u.id },
      user_metadata: { name: u.name },
    });
    if (createErr) {
      console.error(`Failed creating auth user ${email}:`, createErr.message);
      continue;
    }
    authUser = data.user;
    console.log(`Created Supabase Auth user: ${email}`);
  } else {
    console.log(`Already exists in Supabase Auth: ${email}`);
  }

  if (authUser?.id) {
    await sb.from('users').update({ auth_user_id: authUser.id }).eq('id', u.id);
  }
}

console.log('Done syncing public.users -> Supabase Auth.');
