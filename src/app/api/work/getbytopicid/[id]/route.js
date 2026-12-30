import { NextResponse } from "next/server";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { connectResourceDB, loadResource, presentMemberResource } from "@/lib/resource-detail";
import { noResourceCache } from "@/lib/resource-policy.mjs";

const respond = (data, status) => NextResponse.json(data, {
  status, headers: { "Cache-Control": noResourceCache },
});

export async function GET(req, { params }) {
  try {
    if (!req.headers.get("authorization")?.startsWith("Bearer ")) {
      return respond({ error: "Please log in to view this resource." }, 401);
    }
    await connectResourceDB();
    const caller = await resolveAuthenticatedUser(req);
    if (!caller) return respond({ error: "Please log in to view this resource." }, 401);

    const { id } = await params;
    const resource = await loadResource(id);
    if (!resource) return respond({ error: "Topic not found" }, 404);

    const result = await presentMemberResource(resource, caller, { countView: true });
    if (result.status === 403) return respond({ error: "This resource is not publicly accessible" }, 403);
    if (result.status === 404) return respond({ error: "User not found" }, 404);
    return respond(result.data, 200);
  } catch {
    return respond({ error: "Failed to fetch topic" }, 500);
  }
}
