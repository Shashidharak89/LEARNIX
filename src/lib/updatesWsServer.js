import { WebSocketServer } from "ws";
import cloudinary from "@/lib/cloudinary";
import { connectDB } from "@/lib/db";
import File from "@/models/File";
import User from "@/models/User";
import { cleanupExpiredFiles } from "@/lib/fileCleanup";
import { handleCompilerMessage, handleCompilerSocketClose } from "@/lib/compilerWsRunner";
import { randomUUID } from "node:crypto";
import { keepFileFolder } from "@/lib/keepFile";
import { KEEP_FILE_LIMIT } from "@/lib/keepFields";
import { authenticateRequestToken } from "@/lib/authSessions";

const WS_DEFAULT_PORT = Number(process.env.WS_PORT) || 5001;

function extractToken(req) {
  // 1. Authorization header (Bearer token)
  const authHeader = req.headers["authorization"] || req.headers["Authorization"];
  if (authHeader && typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  // 2. Query parameter (?token=...)
  if (req.url) {
    try {
      const parsed = new URL(req.url, "http://localhost");
      const qToken = parsed.searchParams.get("token");
      if (qToken) return qToken.trim();
    } catch {
      // Ignore URL parsing errors
    }
  }

  // 3. Sec-WebSocket-Protocol (e.g., ["bearer", "<token>"])
  const protocolHeader = req.headers["sec-websocket-protocol"];
  if (protocolHeader && typeof protocolHeader === "string") {
    const parts = protocolHeader.split(",").map(s => s.trim());
    for (const part of parts) {
      if (part && part.toLowerCase() !== "bearer") {
        return part;
      }
    }
  }

  return null;
}

export function getOrStartWsServer(desiredPort = WS_DEFAULT_PORT) {
  if (global.__updatesWsServerInstance) {
    return global.__updatesWsServerInstance;
  }

  const activeUploads = new Map();

  const wss = new WebSocketServer({
    port: desiredPort,
    handleProtocols: (protocols) => {
      if (protocols.has("bearer")) return "bearer";
      if (protocols.size > 0) return Array.from(protocols)[0];
      return false;
    }
  });

  wss.on("connection", async (ws, req) => {
    const token = extractToken(req);
    let authenticatedUser = null;

    if (token) {
      try {
        const decoded = await authenticateRequestToken(token);
        if (!decoded) throw new Error("Session revoked or expired");
        authenticatedUser = { userId: decoded.userId, ...decoded };
      } catch (err) {
        console.warn("[WS Server] Token verification failed:", err.message);
      }
    }

    if (authenticatedUser) {
      ws.userId = authenticatedUser.userId;
      ws.sessionId = authenticatedUser.sessionId;
      ws.isAuthenticated = true;
    } else {
      ws.userId = null;
      ws.isAuthenticated = false;
      ws.isGuest = true;
    }

    // Send welcome confirmation
    try {
      ws.send(JSON.stringify({
        type: "authenticated",
        message: "WebSocket connection established",
        userId: ws.userId || "guest"
      }));
    } catch {
      // Socket may be closed
    }

    ws.on("message", async (data) => {
      if (ws.isAuthenticated) {
        try {
          const current = await authenticateRequestToken(token);
          if (!current || String(current.sessionId) !== String(ws.sessionId)) throw new Error("Session revoked or expired");
        } catch {
          ws.send(JSON.stringify({ type: "auth_revoked", message: "Your session is no longer active." }));
          ws.close(4401, "Session revoked");
          return;
        }
      }
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        ws.send(JSON.stringify({ type: "error", message: "Invalid JSON format" }));
        return;
      }

      const { type, uploadId } = msg;

      // Handle Compiler Execution Messages (compiler_run, compiler_stdin, compiler_stop)
      if (type && type.startsWith("compiler_")) {
        handleCompilerMessage(ws, req, msg);
        return;
      }

      switch (type) {
        case "init": {
          const { filename, fileSize, userId, folder: requestedFolder, scope } = msg;
          if (!uploadId || !filename) {
            ws.send(JSON.stringify({
              type: "error",
              uploadId,
              message: "Missing required init fields (uploadId, filename)"
            }));
            return;
          }

          const cloudName = process.env.CLOUDINARY_NAME || process.env.CLOUDINARY_CLOUD_NAME;
          const apiKey = process.env.CLOUDINARY_KEY || process.env.CLOUDINARY_API_KEY;
          const apiSecret = process.env.CLOUDINARY_SECRET || process.env.CLOUDINARY_API_SECRET;

          if (!cloudName || !apiKey || !apiSecret) {
            ws.send(JSON.stringify({
              type: "error",
              uploadId,
              message: "Cloudinary credentials missing on server"
            }));
            return;
          }

          const temporaryUpload = requestedFolder === "uploaded_files" && (!msg.scope || msg.scope === "updates");
          const caller = ws.isAuthenticated
            ? await User.findById(ws.userId).select("usn role").lean().catch(() => null) : null;
          const sharedGuest = String(caller?.usn || "").toUpperCase() === "GUEST092025";
          if (!temporaryUpload && (!caller || sharedGuest)) {
            ws.send(JSON.stringify({ type: "error", uploadId, message: "A registered account is required for this upload." }));
            return;
          }
          const helpUpload = msg.scope === "help" || requestedFolder === "learnix/help";
          if (helpUpload) {
            const admin = ["admin", "superadmin"].includes(caller?.role);
            if (!admin || !/\.jpg$/i.test(filename) || !(fileSize > 0 && fileSize <= 1048576)) {
              ws.send(JSON.stringify({type:"error", uploadId, message:"An admin account and a compressed JPEG are required."}));
              return;
            }
          }
          const timestamp = Math.floor(Date.now() / 1000);
          const isKeepUpload = scope === "keep";
          if (isKeepUpload && (!ws.isAuthenticated || !ws.userId || (userId && String(userId) !== String(ws.userId)))) {
            ws.send(JSON.stringify({ type: "error", uploadId, message: "Sign in to upload files to Keep." }));
            return;
          }
          if (isKeepUpload && (!(Number(fileSize) > 0) || Number(fileSize) > KEEP_FILE_LIMIT)) {
            ws.send(JSON.stringify({ type: "error", uploadId, message: "Choose a file up to 20 MB." }));
            return;
          }
          const targetUserId = temporaryUpload ? null : String(ws.userId);
          const folder = helpUpload ? "learnix/help" : isKeepUpload
            ? keepFileFolder(targetUserId)
            : temporaryUpload ? "uploaded_files" : `updates/${targetUserId}`;
          const sanitizedName = (filename || `upload-${Date.now()}`).slice(-180).replace(/[^a-zA-Z0-9._-]/g, "_");
          const publicId = isKeepUpload ? `${randomUUID()}_${sanitizedName}` : `${Date.now()}_${sanitizedName}`;
          const uploadType = isKeepUpload ? "authenticated" : "upload";
          const resourceType = helpUpload ? "image" : isKeepUpload ? "raw" : "auto";

          const paramsToSign = {
            folder,
            public_id: publicId,
            timestamp,
            ...(isKeepUpload ? { type: uploadType } : {}),
          };

          const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

          activeUploads.set(uploadId, {
            uploadId,
            filename,
            fileSize: Number(fileSize) || 0,
            userId: targetUserId,
            publicId,
            folder,
            uploadType: isKeepUpload ? uploadType : "",
            resourceType,
            timestamp,
            ws
          });

          // Return signed Cloudinary credentials for browser direct chunk upload
          ws.send(JSON.stringify({
            type: "ready",
            uploadId,
            credentials: {
              cloudName,
              apiKey,
              timestamp,
              signature,
              folder,
              publicId,
              uploadType: isKeepUpload ? uploadType : "",
              resourceType,
              uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`
            }
          }));
          break;
        }

        case "progress": {
          const session = activeUploads.get(uploadId);
          if (session) {
            session.bytesUploaded = Number(msg.bytesUploaded) || 0;
            session.percent = Number(msg.percent) || 0;
          }
          break;
        }

        case "complete": {
          activeUploads.delete(uploadId);

          ws.send(JSON.stringify({
            type: "complete_ack",
            uploadId,
            file: msg.file
          }));
          break;
        }

        case "abort": {
          activeUploads.delete(uploadId);
          ws.send(JSON.stringify({ type: "aborted", uploadId }));
          break;
        }

        case "fetch_file": {
          const { fileId } = msg;
          try {
            const cleanId = String(fileId || "").trim().toLowerCase();
            if (!cleanId) {
              ws.send(JSON.stringify({ type: "file_data", fileId, error: "Invalid file code" }));
              break;
            }
            await connectDB();
            cleanupExpiredFiles().catch(() => {});
            const fileDoc = await File.findOne({ fileid: cleanId });
            if (!fileDoc) {
              ws.send(JSON.stringify({ type: "file_data", fileId: cleanId, error: "File not found or expired" }));
              break;
            }
            const isExpired = Date.now() - new Date(fileDoc.createdAt).getTime() > 24 * 60 * 60 * 1000;
            if (isExpired) {
              ws.send(JSON.stringify({ type: "file_data", fileId: cleanId, error: "This file has expired after 24 hours." }));
              break;
            }
            let downloadUrl = fileDoc.cloudinaryUrl;
            if (typeof downloadUrl === "string" && downloadUrl.includes("res.cloudinary.com")) {
              downloadUrl = downloadUrl.replace("/upload/", "/upload/fl_attachment/");
            }
            const nameLower = String(fileDoc.originalName || "").toLowerCase();
            const isImage = (fileDoc.mimeType || "").startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|svg|bmp|tiff)$/i.test(nameLower);
            const isPdf = (fileDoc.mimeType === "application/pdf") || /\.pdf$/i.test(nameLower);
            const isOfficeDoc = /\.(docx?|pptx?|xlsx?|odt|rtf|csv|txt)$/i.test(nameLower);
            let viewUrl = fileDoc.cloudinaryUrl;
            if (!isImage && !isPdf && isOfficeDoc) {
              viewUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(fileDoc.cloudinaryUrl)}`;
            }
            ws.send(JSON.stringify({
              type: "file_data",
              fileId: fileDoc.fileid,
              file: {
                fileid: fileDoc.fileid,
                fileName: fileDoc.originalName,
                mimeType: fileDoc.mimeType,
                size: fileDoc.size,
                isImage,
                isPdf,
                isOfficeDoc,
                cloudinaryUrl: fileDoc.cloudinaryUrl,
                downloadUrl,
                viewUrl,
                createdAt: fileDoc.createdAt
              }
            }));
          } catch (err) {
            ws.send(JSON.stringify({ type: "file_data", fileId, error: err.message || "Failed to fetch file" }));
          }
          break;
        }

        case "check_code": {
          const { customCode } = msg;
          try {
            const clean = String(customCode || "").toLowerCase().trim();
            if (!/^[a-z0-9_-]{3,20}$/.test(clean)) {
              ws.send(JSON.stringify({ type: "code_availability", customCode: clean, available: false, error: "Code must be 3-20 letters/numbers." }));
              break;
            }
            await connectDB();
            const existing = await File.findOne({ fileid: clean });
            ws.send(JSON.stringify({ type: "code_availability", customCode: clean, available: !existing }));
          } catch {
            ws.send(JSON.stringify({ type: "code_availability", customCode, available: false, error: "Database error" }));
          }
          break;
        }

        case "export_database": {
          const { exportId, collection, token: msgToken } = msg;
          try {
            await connectDB();
            const tokenToUse = msgToken || token;
            if (!tokenToUse) {
              ws.send(JSON.stringify({ type: "export_error", exportId, message: "Authorization token required." }));
              break;
            }
            let userId = ws.userId;
            let role = ws.userRole;
            try {
              const decoded = await authenticateRequestToken(tokenToUse);
              if (!decoded || (userId && String(decoded.userId) !== String(userId))) throw new Error("Session revoked or expired");
              userId = decoded.userId;
              const userDoc = await User.findById(userId).select("role usn").lean();
              role = String(userDoc?.usn || "").toUpperCase() === "GUEST092025" ? null : userDoc?.role;
            } catch {
              ws.send(JSON.stringify({ type: "export_error", exportId, message: "Invalid or expired authorization token." }));
              break;
            }

            if (role !== "admin" && role !== "superadmin") {
              ws.send(JSON.stringify({ type: "export_error", exportId, message: "Forbidden. Admin privileges required." }));
              break;
            }

            const { generateCollectionCSV } = await import("@/lib/databaseExportHelper");
            const result = await generateCollectionCSV(collection, (progress) => {
              if (ws.readyState === 1) {
                ws.send(JSON.stringify({
                  type: "export_progress",
                  exportId,
                  collection,
                  percent: progress.percent,
                  processed: progress.processed,
                  total: progress.total,
                  status: progress.status
                }));
              }
            });

            ws.send(JSON.stringify({
              type: "export_complete",
              exportId,
              collection,
              filename: result.filename,
              csvData: result.csvContent,
              rowCount: result.rowCount,
              sizeBytes: result.sizeBytes
            }));
          } catch (err) {
            console.error("[WS Server] export_database error:", err);
            ws.send(JSON.stringify({
              type: "export_error",
              exportId,
              message: err.message || "Failed to generate database export"
            }));
          }
          break;
        }

        default:
          break;
      }
    });

    ws.on("close", () => {
      handleCompilerSocketClose(ws);
      for (const [id, session] of activeUploads.entries()) {
        if (session.ws === ws) {
          activeUploads.delete(id);
        }
      }
    });

    ws.on("error", (err) => {
      console.warn("[WS Server] Socket error:", err.message);
    });
  });

  wss.on("error", (err) => {
    console.error("[WS Server] WebSocket Server error:", err);
  });

  const instance = {
    wss,
    port: desiredPort,
    activeUploads
  };

  global.__updatesWsServerInstance = instance;
  console.log(`[WS Server] WebSocket Server running on ws://localhost:${desiredPort}`);

  return instance;
}
