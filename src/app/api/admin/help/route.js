import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import { saveHelp } from "@/lib/help";
async function change(req) {
  await connectDB();
  const auth = await verifyAdminOrSuperAdmin(req);
  if (!auth.authorized) return auth.response;
  try {
    await saveHelp(req.method,await req.json());
    return Response.json({success:true});
  } catch (error) {
    const conflict = ["ConditionalCheckFailedException","TransactionCanceledException"].includes(error.name);
    return Response.json({error:conflict ? "This item changed or the category still contains guides. Refresh and try again." : error.status ? error.message : "Could not save the change."},{status:conflict ? 409 : error.status || 500});
  }
}
export {change as POST, change as PATCH, change as DELETE};
