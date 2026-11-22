import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { jsonError } from "@/lib/http";
import { searchUsers } from "@/lib/users";

const MAX_QUERY_LENGTH = 100;

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");

  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (!query) return NextResponse.json({ users: [] });
  if (query.length > MAX_QUERY_LENGTH) return jsonError(400, "Search is too long.");

  return NextResponse.json({ users: await searchUsers(query, user.id) });
}
