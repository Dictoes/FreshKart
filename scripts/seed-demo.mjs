// Registers the 4 FreshKart demo accounts via Supabase Auth Signup endpoint.
// Run with: node scripts/seed-demo.mjs

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://jscrwdagknsqznynaynh.supabase.co";
const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_xXSBJCdxYnTeN0pQAdR58g_P3WD-IPw";

const DEMO_USERS = [
  {
    email: "buyer@freshkart.ph",
    password: "FreshKart2026!",
    full_name: "Maria Santos",
    role: "buyer",
    phone: "+63 917 555 0101",
  },
  {
    email: "farmer@freshkart.ph",
    password: "FreshKart2026!",
    full_name: "Mang Kanor Dalaguete",
    role: "farmer",
    phone: "+63 917 555 0202",
  },
  {
    email: "rider@freshkart.ph",
    password: "FreshKart2026!",
    full_name: "Carlo Reyes",
    role: "rider",
    phone: "+63 917 555 0303",
  },
  {
    email: "admin@freshkart.ph",
    password: "FreshKart2026!",
    full_name: "FreshKart Ops Admin",
    role: "buyer", // Elevated to admin securely via DB migration/seed SQL
    phone: "+63 917 555 0404",
  },
];

async function main() {
  for (const user of DEMO_USERS) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: {
        apikey: PUBLISHABLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: user.email,
        password: user.password,
        data: {
          full_name: user.full_name,
          role: user.role,
          phone: user.phone,
        },
      }),
    });

    const json = await res.json();
    console.log(user.email, res.status, json.user?.id || json.msg || json.error_description || "ok");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
