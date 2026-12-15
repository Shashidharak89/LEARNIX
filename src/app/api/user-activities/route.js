import { resolveAuthenticatedUser } from "@/lib/authUser";
import { connectDB } from "@/lib/db";
import { describeVisit } from "@/lib/activity/routes.mjs";
import { enqueue } from "@/lib/activity/queue.mjs";
import redis from "@/lib/redis";

export async function POST(req) {
  if (process.env.ACTIVITY_TRACKING_ENABLED !== "true")
    return new Response(null, { status: 204 });
  const receivedAt = Date.now();
  const path = req.headers.get("x-learnix-page");
  const visit = describeVisit(path);
  if (!visit) return new Response(null, { status: 400 });
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return new Response(null, { status: 401 });
  try {
    await connectDB();
    const identity = await resolveAuthenticatedUser(req);
    if (!identity?._id) return new Response(null, { status: 401 });
    const isAdmin = ["admin", "superadmin"].includes(identity.role);
    if (visit.resourceType === "Administration" && !isAdmin)
      return new Response(null, { status: 403 });
    if (
      !redis ||
      (await enqueue(redis, {
        ...visit,
        receivedAt,
        userId: String(identity._id),
        userRole: isAdmin ? "admin" : "user",
      })) < 0
    )
      throw Error("Queue unavailable");
    return new Response(null, { status: 202 });
  } catch (error) {
    console.error("Activity intake unavailable", error?.name, error?.message);
    return new Response(null, { status: 503 });
  }
}
