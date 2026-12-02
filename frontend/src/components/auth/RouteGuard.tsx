/**
 * @file frontend/src/components/auth/RouteGuard.tsx
 * Protects routes that require authentication.
 * Redirects to /auth/login if the user is not logged in.
 * Shows a loading spinner during the initial auth check.
 */

"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface RouteGuardProps {
  children: React.ReactNode;
  requiredRole?: "student" | "admin";
}

export function RouteGuard({ children, requiredRole }: RouteGuardProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace("/auth/login");
      } else if (requiredRole && user.role !== requiredRole) {
        router.replace("/dashboard");
      }
    }
  }, [user, isLoading, requiredRole, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
      </div>
    );
  }

  if (!user) return null;
  if (requiredRole && user.role !== requiredRole) return null;

  return <>{children}</>;
}
