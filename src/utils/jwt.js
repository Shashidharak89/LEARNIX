import { authenticateRequestToken, signAccessToken } from "@/lib/authSessions";

export function generateToken(userId, sessionId) {
    if (!sessionId) throw new Error("A session ID is required");
    return signAccessToken(userId, sessionId);
}

export async function verifyToken(token) {
    return authenticateRequestToken(token);
}
