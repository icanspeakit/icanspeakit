// The words of one Lernset as a small JSON file, for the word drawer of the teacher's timetable
// (@icanspeak/classroom/setWords.js, where the rows are built; the timetable fetches only the set a
// teacher opens). The path is the same in every course: /lernset-woerter/<id>.json.
import type { APIRoute, GetStaticPaths } from "astro";
import { setWordsRoute } from "@icanspeak/classroom/setWords.js";

export const prerender = true;
export const getStaticPaths: GetStaticPaths = setWordsRoute.getStaticPaths;
export const GET: APIRoute = setWordsRoute.GET;
