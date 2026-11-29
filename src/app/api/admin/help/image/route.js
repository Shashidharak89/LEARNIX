import { randomUUID } from "node:crypto";
import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import cloudinary from "@/lib/cloudinary";
import { destroyCloudinaryFile } from "@/lib/cloudinaryDelete";
export async function POST(req) {
  await connectDB();
  const auth = await verifyAdminOrSuperAdmin(req);
  if (!auth.authorized) return auth.response;
  const { filename, fileSize } = await req.json();
  if (!/\.jpg$/i.test(filename) || !(fileSize > 0 && fileSize <= 1048576)) return Response.json({error:"Choose a compressed JPEG under 1 MB."},{status:400});
  const { cloud_name:cloudName, api_key:apiKey, api_secret:secret } = cloudinary.config();
  const timestamp = Math.floor(Date.now()/1000);
  const folder = "learnix/help";
  const publicId = randomUUID();
  const signature = cloudinary.utils.api_sign_request({folder,public_id:publicId,timestamp},secret);
  return Response.json({credentials:{folder,publicId,timestamp,signature,apiKey,uploadUrl:`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`}});
}
export async function DELETE(req) {
  const auth = await verifyAdminOrSuperAdmin(req);
  if (!auth.authorized) return auth.response;
  const { publicId } = await req.json().catch(() => ({}));
  if (!publicId || !String(publicId).startsWith("learnix/help/")) return Response.json({ error: "Invalid help image." }, { status: 400 });
  const result = await destroyCloudinaryFile(publicId, "image");
  return Response.json({ success: result.success });
}
