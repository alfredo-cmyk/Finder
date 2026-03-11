import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

// DELETE /api/account — delete account and all associated data (GDPR right to erasure)
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Cascade deletes handle favorites, feedbacks, accounts, sessions via schema relations
  await prisma.user.delete({ where: { id: session.user.id } });

  return NextResponse.json({ success: true, message: "Account and all data deleted." });
}

// GET /api/account — return current user info
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      createdAt: true,
      _count: { select: { favorites: true, feedbacks: true } },
    },
  });

  return NextResponse.json({ user });
}
