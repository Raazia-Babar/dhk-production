import { NextResponse } from "next/server";

import {
  timingSafeEqual,
} from "node:crypto";

import {
  cleanupExpiredRecords,
} from "@/lib/database-cleanup";

export const runtime = "nodejs";

export const maxDuration = 60;

function isAuthorized(
  request: Request,
  secret: string
) {
  const authorization =
    request.headers.get("authorization");

  if (!authorization) {
    return false;
  }

  const received = Buffer.from(
    authorization
  );

  const expected = Buffer.from(
    `Bearer ${secret}`
  );

  if (received.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(
    received,
    expected
  );
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return NextResponse.json(
      {
        success: false,
        error: "Cron configuration missing.",
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  if (!isAuthorized(request, secret)) {
    return NextResponse.json(
      {
        success: false,
        error: "Unauthorized.",
      },
      {
        status: 401,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  try {
    const result =
      await cleanupExpiredRecords();

    console.log(
      "Database cleanup completed:",
      result
    );

    return NextResponse.json(
      {
        success: true,

        message:
          "Expired records cleaned successfully.",

        deleted: result,

        executedAt:
          new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    console.error(
      "Database cleanup failed."
    );

    return NextResponse.json(
      {
        success: false,
        error: "Database cleanup failed.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}