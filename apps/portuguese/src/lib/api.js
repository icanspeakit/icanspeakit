// Calls to the site's own server routes: the shared engine's offline stand-in
// (@icanspeak/core/api.js), answering 503 with this course's OFFLINE error.
import { createApi } from "@icanspeak/core/api.js";
import { OFFLINE } from "./backend.js";

export const { apiFetch } = createApi({ OFFLINE });
