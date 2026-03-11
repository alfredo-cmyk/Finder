import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";

const createSchema = z.object({
  deviceId: z.string().min(1).max(128),
  customName: z.string().min(1).max(64).optional(),
  deviceType: z.string().max(32).optional(),
  deviceModel: z.string().max(64).optional(),
});

const updateSchema = z.object({
  deviceId: z.string().min(1).max(128),
  customName: z.string().min(1).max(64),
});

async function getAuthenticatedUserId(req: NextRequest): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

// GET /api/favorites — list the current user's favorites
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = rateLimit(session.user.id);
  if (!rl.success) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const favorites = await prisma.favorite.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ favorites });
}

// POST /api/favorites — add a new favorite
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = rateLimit(session.user.id);
  if (!rl.success) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", details: parsed.error.flatten() }, { status: 400 });
  }

  const { deviceId, customName, deviceType, deviceModel } = parsed.data;

  const favorite = await prisma.favorite.upsert({
    where: { userId_deviceId: { userId: session.user.id, deviceId } },
    update: { customName, deviceType, deviceModel, lastSeen: new Date() },
    create: { userId: session.user.id, deviceId, customName, deviceType, deviceModel },
  });

  return NextResponse.json({ favorite }, { status: 201 });
}

// PUT /api/favorites — rename a favorite
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", details: parsed.error.flatten() }, { status: 400 });
  }

  const { deviceId, customName } = parsed.data;

  const existing = await prisma.favorite.findUnique({
    where: { userId_deviceId: { userId: session.user.id, deviceId } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.favorite.update({
    where: { userId_deviceId: { userId: session.user.id, deviceId } },
    data: { customName, updatedAt: new Date() },
  });

  return NextResponse.json({ favorite: updated });
}

// DELETE /api/favorites?deviceId=xxx — remove a favorite
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const deviceId = req.nextUrl.searchParams.get("deviceId");
  if (!deviceId) {
    return NextResponse.json({ error: "deviceId is required" }, { status: 400 });
  }

  const existing = await prisma.favorite.findUnique({
    where: { userId_deviceId: { userId: session.user.id, deviceId } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.favorite.delete({
    where: { userId_deviceId: { userId: session.user.id, deviceId } },
  });

  return NextResponse.json({ success: true });
}
