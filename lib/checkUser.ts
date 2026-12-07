import { getCurrentUser } from "./auth";
import type { User } from "@/lib/generated/prisma";

/**
 * Syncs the current session user with our database
 * Backward-compatible with previous checkUser() usage
 */
export const checkUser = async (): Promise<User | null> => {
  return await getCurrentUser();
};

