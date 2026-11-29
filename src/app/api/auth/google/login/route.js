import { connectDB } from "@/lib/db";
import { getFirebaseAdminApp } from "@/lib/firebaseAdmin";
import User from "@/models/User";
import { NextResponse } from "next/server";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { errorResponse } from "@/utils/apiResponse";

export async function POST(req) {
    try {
        const body = await req.json().catch(() => ({}));
        const idToken = String(body.idToken || "").trim();

        if (!idToken) {
            return errorResponse("Firebase ID token is required", 400);
        }

        // 1. Verify Firebase token
        let decodedToken;
        try {
            const firebaseAdmin = getFirebaseAdminApp();
            decodedToken = await firebaseAdmin.auth().verifyIdToken(idToken);
        } catch (err) {
            console.warn("Invalid Firebase token:", err.message);
            return errorResponse("Invalid Firebase token", 401);
        }

        // 2. Extract user info
        const email = decodedToken.email?.toLowerCase();
        const firebaseUid = decodedToken.uid;

        if (!email) {
            return errorResponse("Token does not contain an email address", 400);
        }

        // 3. Check MongoDB
        await connectDB();
        const authUser = await resolveAuthenticatedUser(req);
        if (!authUser?._id) return NextResponse.json({ error: "Sign in to link a Google account." }, { status: 401 });

        const emailOwner = await User.findOne({ email, _id: { $ne: authUser._id } }).select("_id").lean();
        if (emailOwner) return NextResponse.json({ error: "This Google account is already linked to another Learnix account." }, { status: 409 });

        const user = await User.findById(authUser._id);
        user.email = email;
        user.firebaseUid = user.firebaseUid || firebaseUid;
        await user.save();
        return NextResponse.json({ success: true, user: { id: user._id, name: user.name, email: user.email, usn: user.usn, profileUrl: user.profileimg } });

    } catch (error) {
        console.error("POST /api/auth/google/login error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
