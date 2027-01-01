import { protectAcademic } from "@/lib/academic-access";
import { stripKeywords } from "@/lib/sanitizeKeywords";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import SMFiles from "@/models/SMFiles";

async function handleGet(req) {
    try {
        await connectDB();
        const url = new URL(req.url);
        const subjectId = url.searchParams.get("subjectId");

        if (!subjectId) {
            return NextResponse.json({ success: false, error: "subjectId query parameter is required" }, { status: 400 });
        }

        const page = parseInt(url.searchParams.get("page")) || 1;
        const limit = parseInt(url.searchParams.get("limit")) || 20;
        const skip = (page - 1) * limit;

        const defaultQuery = { sub: subjectId, type: { $ne: "external" } };
        const sort = { createdAt: 1, _id: 1 };

        const [externalFiles, defaultFiles, total] = await Promise.all([
            page === 1 ? SMFiles.find({ sub: subjectId, type: "external" }).sort(sort).lean() : [],
            SMFiles.find(defaultQuery).sort(sort).skip(skip).limit(limit).lean(),
            SMFiles.countDocuments(defaultQuery)
        ]);

        return NextResponse.json({
            success: true,
            pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
            data: stripKeywords([...externalFiles, ...defaultFiles])
        }, { status: 200 });

    } catch (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export const GET = protectAcademic(handleGet);
