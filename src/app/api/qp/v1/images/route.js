import { protectAcademic } from "@/lib/academic-access";
import { stripKeywords } from "@/lib/sanitizeKeywords";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import QPImages from "@/models/QPImages";
import QPSubjects from "@/models/QPSubjects";
import QPBatches from "@/models/QPBatches";
import QPExamType from "@/models/QPExamType";
import QPColleges from "@/models/QPColleges";

async function handleGet(req) {
    try {
        await connectDB();
        const url = new URL(req.url);
        const page = parseInt(url.searchParams.get("page")) || 1;
        const limit = parseInt(url.searchParams.get("limit")) || 20;
        const skip = (page - 1) * limit;

        const subjectId = url.searchParams.get("subjectId");
        const collegeId = url.searchParams.get("collegeId");
        const batchId = url.searchParams.get("batchId");
        const examTypeId = url.searchParams.get("examTypeId");
        const courseId = url.searchParams.get("courseId");
        const semesterId = url.searchParams.get("semesterId");
        const universityId = url.searchParams.get("universityId");
        
        const query = {};
        if (subjectId) query.subject = subjectId;
        if (collegeId) {
            query.college = collegeId;
        } else if (universityId) {
            const collegesUnderUni = await QPColleges.find({ university: universityId }).select("_id").lean();
            const collegeIds = collegesUnderUni.map(c => c._id);
            query.college = { $in: collegeIds };
        }

        if (batchId) query.batch = batchId;
        if (examTypeId) query.examtype = examTypeId;

        // If course or semester filter is present, ensure subject belongs to that course/semester
        if (courseId || semesterId) {
            const subjectQuery = {};
            if (subjectId) subjectQuery._id = subjectId;

            if (courseId) subjectQuery.course = courseId;
            if (semesterId) subjectQuery.semester = semesterId;
            
            const validSubjects = await QPSubjects.find(subjectQuery).select('_id').lean();
            const validSubjectIds = validSubjects.map(s => s._id);
            query.subject = { $in: validSubjectIds };
        }

        const [records, total] = await Promise.all([
            QPImages.find(query)
                .populate({ path: "subject", model: QPSubjects })
                .populate({ path: "batch", model: QPBatches })
                .populate({ path: "examtype", model: QPExamType })
                .populate({ path: "college", model: QPColleges })
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            QPImages.countDocuments(query)
        ]);

        return NextResponse.json({
            success: true,
            pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
            data: stripKeywords(records)
        }, { status: 200 });

    } catch (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export const GET = protectAcademic(handleGet);
