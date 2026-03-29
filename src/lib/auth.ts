import { auth } from "@clerk/nextjs/server";
import { prisma } from "./prisma";
import { ApiError } from "./errors";
import { Role } from "@prisma/client";

export async function getDbUser() {
  const { userId } = await auth();
  if (!userId) throw new ApiError(401, "Unauthorized");

  const user = await prisma.user.findUnique({
    where: { clerkUserId: userId },
    include: { org: true },
  });

  if (!user) throw new ApiError(404, "User not found. Please contact admin.");
  return user;
}

export async function requireRole(allowedRoles: Role[]) {
  const user = await getDbUser();
  if (!allowedRoles.includes(user.role)) {
    throw new ApiError(403, "Insufficient permissions");
  }
  return user;
}
