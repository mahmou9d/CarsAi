"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { UserRole } from "@/lib/generated/prisma";

export interface AuthUser {
  id: string;
  supabaseUserId: string;
  email: string;
  name?: string;
  fullName?: string;
  imageUrl?: string | null;
  role: UserRole | string;
  isAdmin: boolean;
  primaryEmailAddress: { emailAddress: string };
}

interface AuthContextValue {
  user: AuthUser | null;
  isSignedIn: boolean;
  isLoading: boolean;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isSignedIn: false,
  isLoading: true,
  signOut: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: AuthUser | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [isLoading, setIsLoading] = useState<boolean>(!initialUser);
  const router = useRouter();
  const supabase = createClient();

  const fetchUserProfile = useCallback(async (sessionUser: SupabaseUser | null) => {
    if (!sessionUser) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    const email = sessionUser.email ?? "";
    const fallbackName =
      (sessionUser.user_metadata?.full_name as string | undefined) ||
      email.split("@")[0];

    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser({
            id: data.user.id,
            supabaseUserId: sessionUser.id,
            email,
            name: data.user.name || fallbackName,
            fullName: data.user.name || fallbackName,
            imageUrl:
              data.user.imageUrl ||
              (sessionUser.user_metadata?.avatar_url as string | undefined) ||
              null,
            role: data.user.role || "USER",
            isAdmin: data.user.role === "ADMIN",
            primaryEmailAddress: { emailAddress: email },
          });
          setIsLoading(false);
          return;
        }
      }
    } catch (e) {
      console.error("Failed to load user profile:", e);
    }

    setUser({
      id: sessionUser.id,
      supabaseUserId: sessionUser.id,
      email,
      name: fallbackName,
      fullName: fallbackName,
      imageUrl:
        (sessionUser.user_metadata?.avatar_url as string | undefined) || null,
      role: "USER",
      isAdmin: false,
      primaryEmailAddress: { emailAddress: email },
    });
    setIsLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchUserProfile(session.user);
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        fetchUserProfile(session.user);
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase, fetchUserProfile]);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    router.refresh();
    router.push("/");
  };

  const refreshUser = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user) {
      await fetchUserProfile(session.user);
    } else {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isSignedIn: !!user,
        isLoading,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  return useContext(AuthContext);
}

