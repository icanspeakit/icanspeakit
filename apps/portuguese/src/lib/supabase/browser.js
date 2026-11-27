// Offline stand-in for the Supabase browser client: the shared engine's
// (@icanspeak/core/supabase/browser.js), returning this course's OFFLINE error (see ../backend.js).
import { createSupabaseStandIn } from "@icanspeak/core/supabase/browser.js";
import { OFFLINE } from "../backend.js";

export const { createBrowserSupabase } = createSupabaseStandIn({ OFFLINE });
