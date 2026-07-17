// Creates the FIRST admin. Run once, after `npm run db:migrate`.
//
//   npm run bootstrap:admin -- ops@opadel.co "Ada Yılmaz" "a-strong-password"
//
// Why this script exists: the system is single-tenant and staff-only, so there
// is no public signup, and section grants can only be handed out by an admin.
// That's a chicken-and-egg — nobody can create the first admin from inside the
// app. This uses the service-role key (which bypasses RLS) to break it exactly
// once. Every later staff member is invited from the Personel screen.
//
// It is idempotent: re-running with the same email promotes the existing user
// rather than erroring.
import { createClient } from "@supabase/supabase-js";

const [email, fullName, password] = process.argv.slice(2);

if (!email || !fullName || !password) {
  console.error(
    '\n  Usage: npm run bootstrap:admin -- <email> "<full name>" "<password>"\n',
  );
  process.exit(1);
}
if (password.length < 8) {
  console.error("\n  Password must be at least 8 characters.\n");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    "\n  NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local\n",
  );
  process.exit(1);
}

const admin = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// 1. Create the auth user. The on_auth_user_created trigger mirrors it into
//    public.profiles, so we don't insert that row ourselves.
let userId;
const { data: created, error: createErr } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true, // no inbox round-trip for the founding account
  user_metadata: { full_name: fullName, role: "admin" },
});

if (createErr) {
  // Already exists? Find them and promote instead of failing.
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = list?.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  );
  if (!existing) {
    console.error(`\n  Could not create user: ${createErr.message}\n`);
    process.exit(1);
  }
  userId = existing.id;
  console.log(`User ${email} already exists — promoting.`);
} else {
  userId = created.user.id;
  console.log(`Created auth user ${email}`);
}

// 2. Promote to admin. is_admin implicitly grants every section, so there are
//    no section_memberships rows to write here.
const { error: profileErr } = await admin
  .from("profiles")
  .update({
    full_name: fullName,
    email,
    role: "admin",
    is_admin: true,
    is_active: true,
  })
  .eq("id", userId);

if (profileErr) {
  console.error(`\n  Could not promote profile: ${profileErr.message}`);
  console.error("  Did you run `npm run db:migrate` first?\n");
  process.exit(1);
}

console.log(`\n  ${fullName} <${email}> is now an admin.`);
console.log("  Sign in at /login.\n");
