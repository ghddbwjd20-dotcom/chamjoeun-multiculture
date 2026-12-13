import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { z } from "zod";
export async function GET(request: NextRequest) {
  const user = await currentUser(),
    id = request.nextUrl.searchParams.get("orderId");
  if (user && z.uuid().safeParse(id).success)
    await query(
      "UPDATE orders SET status='failed' WHERE id=$1 AND user_id=$2 AND status='pending' AND payment_key IS NULL",
      [id, user.id],
    );
  return NextResponse.redirect(
    new URL(
      "/payment-result?status=failed",
      process.env.APP_URL || request.url,
    ),
  );
}
