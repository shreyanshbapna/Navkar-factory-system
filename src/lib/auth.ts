import crypto from "crypto";
import { getServerSession } from "next-auth/next";
import { cookies } from "next/headers";
import { NextResponse, NextRequest } from "next/server";
import { authOptions } from "./auth-options";
import { db } from "../prisma/db";
import { User, Role } from "../types";
import { withDbRetry } from "./dbRetry";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto
    .pbkdf2Sync(password, salt, 1000, 64, "sha512")
    .toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const [salt, key] = storedHash.split(":");
    if (!salt || !key) return false;
    const hash = crypto
      .pbkdf2Sync(password, salt, 1000, 64, "sha512")
      .toString("hex");
    return key === hash;
  } catch {
    return false;
  }
}

export async function getAuthenticatedUser(
  req?: Request | NextRequest
): Promise<User | null> {
  try {
    // 1. Try NextAuth session
    const session = await getServerSession(authOptions);
    if (session?.user) {
      if (session.user.id) {
        const idNum = parseInt(session.user.id, 10);
        if (!isNaN(idNum)) {
          const user = await db.orm.public.User.where({ id: idNum }).first();
          if (user && user.role === "OWNER") return user as User;
        }
      }
      if (session.user.email) {
        const user = await db.orm.public.User.where({
          email: session.user.email.toLowerCase().trim(),
        }).first();
        if (user && user.role === "OWNER") return user as User;
      }
    }

    // 2. Try auth_session cookie
    let cookieVal: string | undefined;

    if (req && "cookies" in req && typeof (req as NextRequest).cookies?.get === "function") {
      cookieVal = (req as NextRequest).cookies.get("auth_session")?.value;
    }

    if (!cookieVal && req) {
      const cookieHeader = req.headers.get("cookie");
      if (cookieHeader) {
        const match = cookieHeader.match(/auth_session=([^;]+)/);
        if (match) {
          cookieVal = decodeURIComponent(match[1]);
        }
      }
    }

    if (!cookieVal) {
      try {
        const cookieStore = await cookies();
        cookieVal = cookieStore.get("auth_session")?.value;
      } catch {
        // Outside of request context
      }
    }

    if (cookieVal) {
      const parsed = JSON.parse(cookieVal);
      if (parsed?.id) {
        try {
          const user = await withDbRetry(() =>
            db.orm.public.User.where({ id: parsed.id }).first()
          );
          if (user && user.role === "OWNER") return user as User;
        } catch (dbErr) {
          console.error("Failed to validate auth_session against database:", dbErr);
        }
      }
    }

    return null;
  } catch (err: unknown) {
    const digest = (err as { digest?: string })?.digest;
    if (digest !== "HANGING_PROMISE_REJECTION" && digest !== "NEXT_DYNAMIC_NO_SSR") {
      console.error("getAuthenticatedUser error:", err);
    }
    return null;
  }
}

export async function requireAuth(
  req?: Request | NextRequest,
  allowedRoles?: Role[]
): Promise<
  | { user: User; error?: never }
  | { user?: never; error: NextResponse }
> {
  const user = await getAuthenticatedUser(req);

  if (!user) {
    return {
      error: NextResponse.json(
        {
          error: "Unauthorized",
          message: "Authentication required. Please log in.",
        },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      error: NextResponse.json(
        {
          error: "Forbidden",
          message: `Access denied. Requires one of roles: [${allowedRoles.join(
            ", "
          )}]. Current role: ${user.role}`,
        },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export function getWorkspaceOwnerId(user: { id: number; ownerId?: number | null }): number {
  return user.ownerId ?? user.id;
}
