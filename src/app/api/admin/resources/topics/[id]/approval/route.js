/* global TextDecoder */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import { connectResourceDB, loadResource } from "@/lib/resource-detail";
import { approvalCollectionName, aiResourceEnabled, reviewedApproval } from "@/lib/resource-approval.mjs";
import { isPublishedResource, noResourceCache, resourceIdPattern, resourceRevision } from "@/lib/resource-policy.mjs";

const response = (data, status = 200) => NextResponse.json(data, {
  status, headers: { "Cache-Control": noResourceCache },
});

async function withTopic(req, params, operation) {
  try {
    const { id } = await params;
    if (!resourceIdPattern.test(id)) return response({ error: "Invalid topic ID." }, 400);
    if (!req.headers.get("authorization")?.startsWith("Bearer ")) {
      return response({ error: "Administrator sign-in required." }, 401);
    }
    await connectResourceDB();
    const authorization = await verifyAdminOrSuperAdmin(req);
    if (!authorization.authorized) {
      authorization.response.headers.set("Cache-Control", noResourceCache);
      return authorization.response;
    }
    const resource = await loadResource(id);
    if (!resource) return response({ error: "Resource unavailable." }, 404);
    return await operation(mongoose.connection.collection(approvalCollectionName), resource, authorization.caller);
  } catch (error) {
    if (error?.code === 11000) return response({ error: "Approval changed. Reopen the review and try again." }, 409);
    return response({ error: "Could not process resource approval." }, 500);
  }
}

export function GET(req, { params }) {
  return withTopic(req, params, async (approvals, { topic, subject }) => {
    const approval = await approvals.findOne({ _id: topic._id }, { projection: { reviewedBy: 0 }, maxTimeMS: 3000 });
    return response({
      title: topic.topic,
      subject: subject.subject,
      eligible: isPublishedResource(topic) && isPublishedResource(subject),
      revision: resourceRevision(topic, subject),
      approval,
      aiAccessEnabled: aiResourceEnabled(approval),
    });
  });
}

export function PUT(req, { params }) {
  return withTopic(req, params, async (approvals, { topic, subject }, caller) => {
    const contentType = req.headers.get("content-type") || "";
    if (!contentType.startsWith("application/json")) return response({ error: "JSON is required." }, 415);
    // Bound input before JSON parsing, including chunked requests.
    const decoder = new TextDecoder();
    let bytes = 0;
    let raw = "";
    for await (const chunk of req.body ?? []) {
      bytes += chunk.byteLength;
      if (bytes > 1600000) return response({ error: "Approval is too large." }, 413);
      raw += decoder.decode(chunk, { stream: true });
    }
    let input;
    try {
      input = JSON.parse(raw + decoder.decode());
    } catch {
      return response({ error: "Invalid JSON." }, 400);
    }
    if (typeof input?.aiAccessEnabled === "boolean") {
      const modified = new Date();
      await approvals.updateOne({ _id: topic._id }, {
        $set: { aiAccessDisabled: !input.aiAccessEnabled, modified, revision: resourceRevision(topic, subject) },
        $setOnInsert: { published: false, crawlers: [] },
      }, { upsert: true, maxTimeMS: 3000 });
      return response({ modified, aiAccessEnabled: input.aiAccessEnabled });
    }
    if (!isPublishedResource(topic) || !isPublishedResource(subject)) {
      return response({ error: "The topic and its subject must both be public." }, 409);
    }
    const revision = resourceRevision(topic, subject);
    if (input?.revision !== revision) return response({ error: "Resource changed. Reopen the review." }, 409);
    const approval = reviewedApproval(input);
    if (!approval) return response({ error: "Review distribution rights, add a public description and include text for selected crawlers." }, 400);
    const modified = new Date();
    const expected = input.previousModified === null ? null : new Date(input.previousModified);
    if (expected && !Number.isFinite(expected.getTime())) return response({ error: "Invalid approval version." }, 400);
    const existing = await approvals.findOne({ _id: topic._id }, { projection: { aiAccessDisabled: 1 }, maxTimeMS: 3000 });
    const document = { ...approval, _id: topic._id, revision, modified, reviewedBy: caller._id,
      ...(existing?.aiAccessDisabled === true ? { aiAccessDisabled: true } : {}) };
    if (!expected) {
      await approvals.insertOne(document);
    } else {
      const result = await approvals.replaceOne({ _id: topic._id, modified: expected }, document);
      if (!result.matchedCount) return response({ error: "Approval changed. Reopen the review." }, 409);
    }
    return response({ modified });
  });
}

export function DELETE(req, { params }) {
  return withTopic(req, params, async (approvals, { topic }) => {
    const input = await req.json().catch(() => ({}));
    if (input.aiAccessEnabled === true) return response({ error: "Use PUT to update resource AI access." }, 400);
    const modified = new Date();
    await approvals.updateOne({ _id: topic._id }, {
      $set: { aiAccessDisabled: true, modified },
    }, { upsert: true });
    return response({ revoked: true, modified });
  });
}
