/* global AbortSignal */
import { isAcademicFileOrigin } from "@/lib/academic-access.mjs";
import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { PDFDocument, PageSizes } from "pdf-lib";
import { buildQuestionPaperPdfImages, buildQuestionPaperResponse, getQuestionPaperByTreePath } from "../../../../../store";

async function handlePost(req, { params }) {
    try {
        const { semester, batch, examType } = await params;
        const body = await req.json().catch(() => ({}));
        const subject = body?.subject || "";

        const paper = await getQuestionPaperByTreePath(semester, batch, examType);

        if (!paper) {
            return NextResponse.json(
                { error: "Question paper not found" },
                { status: 404 }
            );
        }

        const paperData = buildQuestionPaperResponse(paper, subject);
        const images = buildQuestionPaperPdfImages(paper, subject);

        if (!images.length) {
            return NextResponse.json(
                { error: subject ? "No images available for this subject" : "No images available for this question paper" },
                { status: 400 }
            );
        }

        const pdfDoc = await PDFDocument.create();

        for (let i = 0; i < images.length; i++) {
            const imageUrl = images[i];

            try {
                if (!isAcademicFileOrigin(imageUrl)) continue;
                const imageResponse = await fetch(imageUrl, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000) });
                if (!imageResponse.ok) continue;

                const imageBuffer = await imageResponse.arrayBuffer();
                const contentType = imageResponse.headers.get("content-type") || "";

                let image;
                if (contentType.includes("png") || imageUrl.toLowerCase().includes(".png")) {
                    image = await pdfDoc.embedPng(imageBuffer);
                } else {
                    image = await pdfDoc.embedJpg(imageBuffer);
                }

                const page = pdfDoc.addPage(PageSizes.A4);
                const pageWidth = page.getWidth();
                const pageHeight = page.getHeight();
                const padding = 10;

                const maxWidth = pageWidth - (padding * 2);
                const maxHeight = pageHeight - (padding * 2);

                const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
                const scaledWidth = image.width * scale;
                const scaledHeight = image.height * scale;

                const x = (pageWidth - scaledWidth) / 2;
                const y = (pageHeight - scaledHeight) / 2;

                page.drawImage(image, {
                    x,
                    y,
                    width: scaledWidth,
                    height: scaledHeight,
                });
            } catch (imgError) {
                console.error(`Error processing image ${i + 1}:`, imgError);
            }
        }

        const pdfBytes = await pdfDoc.save();
        const fileName = `${paperData.semesterLabel}_${paperData.batch}_${paperData.examType}${subject ? `_${subject}` : ""}.pdf`
            .replace(/[^a-zA-Z0-9._-]/g, "_");

        return new NextResponse(pdfBytes, {
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${fileName}"`,
            },
        });
    } catch (error) {
        console.error("POST /api/question-papers/tree/[semester]/[batch]/[examType]/download-pdf error:", error);
        return NextResponse.json(
            { error: "Failed to generate PDF" },
            { status: 500 }
        );
    }
}

export const POST = protectAcademic(handlePost);
