import fs from "fs/promises";
import path from "path";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { sellOrderImages, sellOrders } from "@/db/schema";
import { getSessionUser, hasPerm, isStaffRole } from "@/lib/auth";
import { audit } from "@/lib/notify";

export const runtime = "nodejs";

/** Private, authorized access to uploaded gift card images. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  const [img] = await db.select().from(sellOrderImages).where(eq(sellOrderImages.id, id)).limit(1);
  if (!img) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [order] = await db.select({ userId: sellOrders.userId }).from(sellOrders)
    .where(eq(sellOrders.id, img.orderId)).limit(1);

  const isOwner = order?.userId === user.id;
  const isStaffViewer = isStaffRole(user.role) && hasPerm(user.role, "sell_orders.view");
  if (!isOwner && !isStaffViewer) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Record every staff access to sensitive card images.
  if (isStaffViewer && !isOwner) {
    await audit(user.id, "sell_image.view", "sell_order_image", id);
  }

  const uploadRoot = path.resolve(process.cwd(), "data", "uploads");
  const abs = path.resolve(process.cwd(), img.filePath);
  const relative = path.relative(uploadRoot, abs);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  try {
    const buf = await fs.readFile(abs);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": img.mime,
        "Cache-Control": "private, max-age=60",
        "Content-Disposition": `inline; filename="${img.originalName.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "File unavailable" }, { status: 404 });
  }
}
