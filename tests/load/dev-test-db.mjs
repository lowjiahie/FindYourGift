// Runs `next dev` against the TEST Supabase project from .env.loadtest instead of
// the real one in .env.local, so end-to-end tests never touch the real event.
import { spawn } from "node:child_process";
process.loadEnvFile(".env.loadtest");
const { LT_URL, LT_ANON, LT_SERVICE } = process.env;
if (!LT_URL || !LT_ANON || !LT_SERVICE) throw new Error("Fill in .env.loadtest first");
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: LT_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: LT_ANON, SUPABASE_SERVICE_ROLE_KEY: LT_SERVICE, NEXT_PUBLIC_SITE_URL: "" };
const child = spawn(process.execPath, ["--use-system-ca", "node_modules/next/dist/bin/next", "dev", "-p", "3000"], { env, stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
