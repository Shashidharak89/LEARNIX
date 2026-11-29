"use client";
import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import axios from "axios";
import { MenuIcon, XIcon } from "@animateicons/react/lucide";
import "./styles/Navbar.css";
import { verifyTokenAndSyncAuth, signOutFromBrowser } from "@/lib/clientAuth";

import NavbarSearch from "./NavbarSearch";
import AppSidebar from "./AppSidebar";

function NavbarSearchParamsWrapper({ children }) {
  const searchParams = useSearchParams();
  return children(searchParams);
}

const NavbarContent = ({ searchParams }) => {
  const pathname = usePathname();

  const getLoginHref = () => {
    if (!pathname || pathname === "/login" || pathname === "/signup") return "/login";
    const queryString = searchParams?.toString();
    const full = pathname + (queryString ? `?${queryString}` : "");
    return `/login?redirect=${encodeURIComponent(full)}`;
  };

  useEffect(() => {
    if (typeof window !== "undefined" && pathname && pathname !== "/login" && pathname !== "/signup") {
      const queryString = searchParams?.toString();
      const full = pathname + (queryString ? `?${queryString}` : "");
      window.sessionStorage.setItem("learnix_last_page", full);
    }
  }, [pathname, searchParams]);

  const [isOpen, setIsOpen] = useState(false);
  const [hasUSN, setHasUSN] = useState(false);
  const [userRole, setUserRole] = useState("");
  const [account, setAccount] = useState({ name: "", usn: "", profileimg: "" });
  const [navHidden, setNavHidden] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const showStoredAccount = () => {
      const storedToken = localStorage.getItem("token");
      const storedUsn = localStorage.getItem("usn");
      const signedIn = Boolean(storedToken && storedUsn);
      setHasUSN(signedIn);
      setUserRole(signedIn ? localStorage.getItem("role") || "" : "");
      setAccount(signedIn ? {
        name: localStorage.getItem("name") || "",
        usn: storedUsn,
        profileimg: localStorage.getItem("profileimg") || "",
      } : { name: "", usn: "", profileimg: "" });
    };

    showStoredAccount();

    // Keep the stored account visible while checking the session in the background.
    verifyTokenAndSyncAuth({ background: true }).then((user) => {
      if (user) {
        setHasUSN(true);
        setUserRole(user.role || localStorage.getItem("role") || "");
        setAccount({
          name: user.name || localStorage.getItem("name") || "",
          usn: user.usn || localStorage.getItem("usn") || "",
          profileimg: user.profileimg || "",
        });
      } else if (!localStorage.getItem("token")) {
        showStoredAccount();
      }
    });

    // keep hasUSN in sync if localStorage changes in other tabs
    const onStorage = (e) => {
      if (e.key === "token") showStoredAccount();
      if (e.key === "usn") {
        setHasUSN(Boolean(localStorage.getItem("token") && e.newValue));
        setAccount((current) => ({
          ...current,
          usn: e.newValue || "",
          name: e.newValue ? (localStorage.getItem("name") || current.name) : "",
          profileimg: e.newValue ? current.profileimg : "",
        }));
      }
      if (e.key === "role") {
        setUserRole(e.newValue || "");
      }
      if (e.key === "name") setAccount((current) => ({ ...current, name: e.newValue || "" }));
      if (e.key === "profileimg") setAccount((current) => ({ ...current, profileimg: e.newValue || "" }));
    };

    const onAuthSynced = (e) => {
      const syncedUsn = e?.detail?.user?.usn || localStorage.getItem("usn");
      const syncedRole = e?.detail?.user?.role || localStorage.getItem("role") || "";
      setHasUSN(!!syncedUsn);
      setUserRole(syncedRole);
      setAccount({
        name: e?.detail?.user?.name || localStorage.getItem("name") || "",
        usn: syncedUsn || "",
        profileimg: e?.detail?.user?.profileimg || "",
      });
    };

    const onAuthExpired = () => {
      setHasUSN(false);
      setUserRole("");
      setAccount({ name: "", usn: "", profileimg: "" });
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("learnix:auth-synced", onAuthSynced);
    window.addEventListener("learnix:auth-expired", onAuthExpired);

    // ---------- aligned interval logic ----------
    let intervalId = null;
    let timeoutId = null;
    let stopped = false;

    const sendActive = async () => {
      try {
        const currentUsn = localStorage.getItem("usn");
        if (!currentUsn) return; // don't call if not logged in
        await axios.post("/api/user/active", { usn: currentUsn });
      } catch (error) {
        console.error("Failed to update active time:", error);
      }
    };

    const startAligned = () => {
      // clear previous timers if any
      if (timeoutId) clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);

      // calculate ms until next full minute (:00)
      const now = new Date();
      const msUntilNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();

      // wait until the next minute boundary, then send and schedule every 60s
      timeoutId = setTimeout(async () => {
        if (stopped) return;
        await sendActive(); // fire exactly at :00
        intervalId = setInterval(sendActive, 60000); // thereafter every 60s
      }, msUntilNextMinute);
    };

    // visibility handling: pause when hidden to avoid wasted calls
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        stopped = true;
        if (timeoutId) clearTimeout(timeoutId);
        if (intervalId) clearInterval(intervalId);
        timeoutId = null;
        intervalId = null;
      } else {
        stopped = false;
        startAligned();
      }
    };

    // start aligned interval only if user exists now OR start anyway (it will early-return if no usn)
    startAligned();
    document.addEventListener("visibilitychange", handleVisibility);

    // cleanup on unmount
    return () => {
      stopped = true;
      if (timeoutId) clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("learnix:auth-synced", onAuthSynced);
      window.removeEventListener("learnix:auth-expired", onAuthExpired);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 0) {
        // at the very top — always show
        setNavHidden(false);
      } else if (currentY > lastScrollY.current + 4) {
        // scrolling down by more than 4px — hide
        setNavHidden(true);
        if (isOpen) setIsOpen(false);
      } else if (currentY < lastScrollY.current - 4) {
        // scrolling up by more than 4px — show
        setNavHidden(false);
      }
      lastScrollY.current = currentY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isOpen]);

  const hoverTimeoutRef = useRef(null);
  const menuIconRef = useRef(null);
  const xIconRef = useRef(null);

  const toggleSidebar = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setIsOpen(!isOpen);
  };

  const closeSidebar = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setIsOpen(false);
  };

  const handleMenuMouseEnter = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    if (isOpen) {
      xIconRef.current?.startAnimation?.();
    } else {
      menuIconRef.current?.startAnimation?.();
    }
    setIsOpen(true);
  };

  const handleMenuMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    if (isOpen) {
      xIconRef.current?.stopAnimation?.();
    } else {
      menuIconRef.current?.stopAnimation?.();
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 220);
  };

  const handleSidebarMouseEnter = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
  };

  const handleSidebarMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 220);
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  const handleSignout = () => {
    signOutFromBrowser("You have been signed out.");
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && isOpen) {
        closeSidebar();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (pathname?.startsWith("/learnix-code") || pathname?.startsWith("/test")) {
    return null;
  }

  return (
    <>
      {/* Main Navbar */}
      <nav className={`learnix-navbar-container${navHidden ? " navbar--hidden" : ""}`}>
        {/* Logo */}
        <div className="learnix-navbar-brand">
          <Link href="/" className="learnix-logo-link">
            <Image
              src="https://res.cloudinary.com/ddycnd409/image/upload/v1758341529/Picsart_25-09-18_21-28-57-720-removebg-preview_hjouiw.png"
              alt="Learnix Logo"
              width={500}
              height={171}
              className="learnix-logo-image"
              priority
            />
          </Link>
        </div>

        {/* Right Section - Search & Menu Toggle */}
        <div className="learnix-navbar-right">
          {/* Always-Available Navbar Search */}
          <NavbarSearch />

          {/* Menu Toggle Button */}
          <button
            className={`learnix-menu-toggle-btn ${isOpen ? "learnix-menu-open" : ""}`}
            onClick={toggleSidebar}
            onMouseEnter={handleMenuMouseEnter}
            onMouseLeave={handleMenuMouseLeave}
            aria-label="Toggle navigation menu"
            aria-expanded={isOpen}
          >
            <span className="learnix-menu-icon">
              {isOpen ? (
                <XIcon ref={xIconRef} size={22} />
              ) : (
                <MenuIcon ref={menuIconRef} size={22} />
              )}
            </span>
          </button>
        </div>
      </nav>

      {/* App Sidebar */}
      <AppSidebar
        isOpen={isOpen}
        onClose={closeSidebar}
        hasUSN={hasUSN}
        userRole={userRole}
        account={account}
        getLoginHref={getLoginHref}
        handleSignout={handleSignout}
        onMouseEnter={handleSidebarMouseEnter}
        onMouseLeave={handleSidebarMouseLeave}
      />
    </>
  );
};

export const Navbar = () => {
  return (
    <Suspense fallback={<NavbarContent searchParams={null} />}>
      <NavbarSearchParamsWrapper>
        {(searchParams) => <NavbarContent searchParams={searchParams} />}
      </NavbarSearchParamsWrapper>
    </Suspense>
  );
};
