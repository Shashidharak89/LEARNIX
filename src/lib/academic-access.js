import { resolveAuthenticatedUser } from "@/lib/authUser";
import { connectDB } from "@/lib/db";
import { academicAccessStatus, privateAcademicCache } from "./academic-access.mjs";

function privateResponse(response) {
  const headers = new globalThis.Headers(response.headers);
  headers.set("Cache-Control", privateAcademicCache);
  headers.append("Vary", "Authorization");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function protectAcademic(handler, options = {}) {
  return async (req, context) => {
    if (options.when && !options.when(new URL(req.url))) return handler(req, context);
    let user = null;
    if (req.headers.get("authorization")?.startsWith("Bearer ")) {
      await connectDB();
      user = await resolveAuthenticatedUser(req);
    }
    const status = academicAccessStatus(user, options);
    if (status !== 200) {
      return privateResponse(Response.json({ error: status === 401 ? "Sign in to continue." : "Access denied." }, { status }));
    }
    return privateResponse(await handler(req, context, user));
  };
}
