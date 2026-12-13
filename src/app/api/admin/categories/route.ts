import { requireAdmin } from "@/lib/server/admin-auth";
import { createCategory, listAdminCategories } from "@/lib/server/categories";
import { jsonError, readJson } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    return Response.json({ categories: await listAdminCategories() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const category = await createCategory(await readJson(request));
    return Response.json({ category }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return jsonError(error); }
}
