import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../src/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ user: null });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        role: user.role,
        ownerId: user.ownerId ?? null,
        dueAmount: user.dueAmount,
      },
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}
