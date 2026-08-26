import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [packageText, netlify, supabaseClient] = await Promise.all([
  readFile(new URL("../package.json", import.meta.url), "utf8"),
  readFile(new URL("../netlify.toml", import.meta.url), "utf8"),
  readFile(new URL("../lib/supabase.ts", import.meta.url), "utf8"),
]);

test("Netlify export uses the standard Next.js build", () => {
  const pkg = JSON.parse(packageText);
  assert.equal(pkg.scripts.build, "next build");
  assert.match(netlify, /command = "npm run build"/);
});

test("Supabase browser configuration comes from public environment variables", () => {
  assert.match(supabaseClient, /NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(supabaseClient, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.doesNotMatch(supabaseClient, /service_role/i);
  assert.doesNotMatch(supabaseClient, /fhallebzyvixbknowpha/);
});
