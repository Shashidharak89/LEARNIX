"use client";

import { useCallback } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

export function useMaterialsAuthGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requireAuth = useCallback(
    (e) => {
      if (localStorage.getItem("token") || localStorage.getItem("usn")) return true;
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      const query = searchParams?.toString();
      const redirectPath = query ? `${pathname}?${query}` : pathname || "/materials";
      router.push(`/login?redirect=${encodeURIComponent(redirectPath)}`);
      return false;
    },
    [pathname, searchParams, router]
  );

  return { requireAuth };
}

