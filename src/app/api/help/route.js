import { directory } from "@/lib/help";
export const dynamic = "force-dynamic";
export async function GET(req) {
  try { return Response.json(await directory(new URL(req.url).searchParams)); }
  catch { return Response.json({error:"Help could not be loaded."},{status:503}); }
}
