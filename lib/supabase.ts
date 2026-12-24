import { createClient } from "@supabase/supabase-js";
// Public values only. Row Level Security protects the data.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://not-configured.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "not-configured");
