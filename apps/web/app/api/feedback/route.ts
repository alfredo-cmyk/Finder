import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import {
  defaultCalibration,
  updateCalibration,
  type DeviceType,
  type FindFeedback,
} from "@finder/core";

const feedbackSchema = z.object({
  deviceId: z.string().min(1).max(128),
  deviceType: z.string().max(32),
  finalRssi: z.number().min(-150).max(0),
  estimatedDist: z.number().min(0).max(1000),
  actualDist: z.number().min(0).max(1000),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  signalSources: z
    .object({
      ble: z.number().optional(),
      wifi: z.number().optional(),
      audio: z.number().optional(),
    })
    .optional(),
});

// POST /api/feedback — submit "Found It" feedback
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
  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", details: parsed.error.flatten() }, { status: 400 });
  }

  const { deviceId, deviceType, finalRssi, estimatedDist, actualDist, lat, lng, signalSources } =
    parsed.data;

  // Find favorite for this user+device (optional link)
  const favorite = await prisma.favorite.findUnique({
    where: { userId_deviceId: { userId: session.user.id, deviceId } },
  });

  // Store feedback record
  await prisma.deviceFeedback.create({
    data: {
      userId: session.user.id,
      deviceId,
      favoriteId: favorite?.id ?? null,
      deviceType,
      finalRssi,
      estimatedDist,
      actualDist,
      lat: lat ?? null,
      lng: lng ?? null,
      signalSources: JSON.stringify(signalSources ?? {}),
    },
  });

  // Update calibration model for this device type
  await updateCalibrationModel(deviceType as DeviceType, {
    deviceId,
    deviceType: deviceType as DeviceType,
    finalRssi,
    estimatedDist,
    actualDist,
    lat,
    lng,
    signalSources: signalSources ?? {},
  });

  return NextResponse.json({ success: true, message: "Thanks! Finder gets smarter with every find." });
}

async function updateCalibrationModel(deviceType: DeviceType, feedback: FindFeedback) {
  // Fetch or create existing calibration row
  const existing = await prisma.calibrationModel.findUnique({
    where: { deviceType },
  });

  const currentModel = existing
    ? {
        deviceType,
        txPowerAdj: existing.txPowerAdj,
        pathLossN: existing.pathLossN,
        sampleCount: existing.sampleCount,
      }
    : defaultCalibration(deviceType);

  const updated = updateCalibration(currentModel, feedback);

  await prisma.calibrationModel.upsert({
    where: { deviceType },
    update: {
      txPowerAdj: updated.txPowerAdj,
      pathLossN: updated.pathLossN,
      sampleCount: updated.sampleCount,
    },
    create: {
      deviceType,
      txPowerAdj: updated.txPowerAdj,
      pathLossN: updated.pathLossN,
      sampleCount: updated.sampleCount,
    },
  });
}

// GET /api/feedback/calibration — return current calibration models (for the client)
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const models = await prisma.calibrationModel.findMany();
  return NextResponse.json({ calibration: models });
}
