import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import cloudinary from "@/lib/cloudinary";
export async function POST(req) {
  await connectDB();
  const auth = await verifyAdminOrSuperAdmin(req);
  if (!auth.authorized) return auth.response;
  const image = (await req.formData()).get("image");
  if (image?.type !== "image/jpeg" || image.size > 1024*1024) return Response.json({error:"Choose a compressed JPEG under 1 MB."},{status:400});
  try {
    const data = Buffer.from(await image.arrayBuffer()).toString("base64");
    const result = await cloudinary.uploader.upload("data:image/jpeg;base64,"+data,{folder:"learnix/help",resource_type:"image"});
    return Response.json({url:result.secure_url});
  } catch { return Response.json({error:"Screenshot upload failed."},{status:502}); }
}
