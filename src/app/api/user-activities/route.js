import { resolveAuthenticatedUser } from "@/lib/authUser";
import { connectDB } from "@/lib/db";
import mongoose from "mongoose";
import { describeVisit } from "@/lib/activity/routes.mjs";
import { recordUserActivity } from "@/lib/activity/record.mjs";

export async function POST(req) {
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
    const activity = { ...visit };
    if (visit.resourceId && mongoose.Types.ObjectId.isValid(visit.resourceId)) {
      const id = new mongoose.Types.ObjectId(visit.resourceId);
      const lookup = visit.pagePath.startsWith("/resources/subject/")
        ? ["subjects", "subject"]
        : visit.pagePath.startsWith("/qp/subject/")
          ? ["qpsubjects", "name"]
          : visit.resourceType === "Resources"
            ? ["topics", "topic"]
            : visit.resourceType === "Updates"
              ? ["updates", "title"]
              : null;
      if (lookup) {
        const [collection, field] = lookup;
        const resource = await mongoose.connection.collection(collection).findOne(
          { _id: id },
          { projection: { [field]: 1 } },
        );
        activity.resourceTitle = resource?.[field];
      } else if (visit.resourceType === "Question papers") {
        const paper = await mongoose.connection.collection("qpimages").findOne(
          { _id: id },
          { projection: { subject: 1 } },
        );
        if (paper?.subject) {
          const subject = await mongoose.connection.collection("qpsubjects").findOne(
            { _id: paper.subject },
            { projection: { name: 1 } },
          );
          activity.resourceTitle = subject?.name;
        }
      }
    }
    await recordUserActivity(identity, activity);
    return new Response(null, { status: 202 });
  } catch (error) {
    console.error("Activity intake unavailable", error?.name, error?.message);
    return new Response(null, { status: 503 });
  }
}
