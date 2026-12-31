"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { FiChevronDown, FiSettings } from "react-icons/fi";
import { LayersIcon } from "./icons/LayersIcon";
import { WrenchIcon } from "./icons/WrenchIcon";
import { GraduationCapIcon } from "./icons/GraduationCapIcon";
import {
  ShieldCheckIcon,
  LogInIcon,
  FolderIcon,
  FolderLockIcon,
  BellIcon,
  BookOpenIcon,
  FileTextIcon,
  InfoIcon,
  ClipboardIcon,
  BookmarkIcon,
  LogOutIcon,
  XIcon,
} from "@animateicons/react/lucide";

function SidebarLink({
  href,
  onClick,
  icon: Icon,
  logoSrc,
  text,
  tabIndex,
  className = "",
}) {
  const iconRef = useRef(null);

  const handleMouseEnter = () => {
    iconRef.current?.startAnimation?.();
  };

  const handleMouseLeave = () => {
    iconRef.current?.stopAnimation?.();
  };

  return (
    <Link
      href={href}
      className={`learnix-nav-item ${className}`.trim()}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      tabIndex={tabIndex}
    >
      <span className="learnix-nav-icon">
        {logoSrc ? (
          <Image
            src={logoSrc}
            alt={text}
            width={18}
            height={18}
            style={{ objectFit: "contain", borderRadius: "4px" }}
          />
        ) : (
          Icon && <Icon ref={iconRef} size={18} />
        )}
      </span>
      <span className="learnix-nav-text">{text}</span>
    </Link>
  );
}

function WorkspaceSidebarItem({ isOpen, onClose }) {
  const iconRef = useRef(null);

  const handleMouseEnter = () => {
    iconRef.current?.startAnimation?.();
  };

  const handleMouseLeave = () => {
    iconRef.current?.stopAnimation?.();
  };

  return (
    <div
      className="learnix-workspace-menu-group"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Link
        href="/workspace"
        className="learnix-nav-item learnix-workspace-parent-link"
        onClick={onClose}
        tabIndex={isOpen ? 0 : -1}
      >
        <span className="learnix-nav-icon">
          <LayersIcon ref={iconRef} size={18} />
        </span>
        <span className="learnix-nav-text">Workspace</span>
        <span className="learnix-workspace-arrow">
          <FiChevronDown size={15} />
        </span>
      </Link>

      {/* Popdown Subitems: Manage Updates & Manage Resources */}
      <div className="learnix-workspace-subitems">
        <Link
          href="/upload/updates"
          className="learnix-workspace-subitem"
          onClick={onClose}
          tabIndex={isOpen ? 0 : -1}
        >
          <span className="learnix-subitem-icon">
            <BellIcon size={14} />
          </span>
          <span className="learnix-subitem-text">Manage Updates</span>
        </Link>
        <Link
          href="/resources/upload"
          className="learnix-workspace-subitem"
          onClick={onClose}
          tabIndex={isOpen ? 0 : -1}
        >
          <span className="learnix-subitem-icon">
            <FolderIcon size={14} />
          </span>
          <span className="learnix-subitem-text">Manage Resources</span>
        </Link>
      </div>
    </div>
  );
}

export default function AppSidebar({
  isOpen,
  onClose,
  hasUSN,
  userRole,
  account = {},
  getLoginHref,
  handleSignout,
  onMouseEnter,
  onMouseLeave,
}) {
  const closeIconRef = useRef(null);
  const drawerRef = useRef(null);
  const logoutIconRef = useRef(null);
  const profileFallback = "https://res.cloudinary.com/dihocserl/image/upload/v1758109403/profile-blue-icon_w3vbnt.webp";

  useEffect(() => {
    if (isOpen) closeIconRef.current?.focus?.();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Tab") return;
      const items = drawerRef.current?.querySelectorAll('a[href], button:not([disabled])');
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  return (
    <>
      {/* Sidebar Backdrop Overlay */}
      {isOpen && (
        <div
          className="learnix-sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Navigation Sidebar Drawer */}
      <aside
        id="learnix-navigation-drawer"
        ref={drawerRef}
        className={`learnix-navigation-sidebar ${isOpen ? "learnix-sidebar-active" : ""}`}
        aria-hidden={!isOpen}
        role="dialog"
        aria-modal={isOpen ? "true" : undefined}
        aria-label="Navigation menu"
        inert={!isOpen}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        {/* Sidebar Header */}
        <div className="learnix-sidebar-top">
          <button
            type="button"
            className="learnix-sidebar-close-button"
            onClick={onClose}
            onMouseEnter={() => closeIconRef.current?.startAnimation?.()}
            onMouseLeave={() => closeIconRef.current?.stopAnimation?.()}
            aria-label="Close navigation menu"
          >
            <XIcon ref={closeIconRef} size={18} />
          </button>
          <div className="learnix-sidebar-logo">
            <Image
              src="https://res.cloudinary.com/ddycnd409/image/upload/v1758341529/Picsart_25-09-18_21-28-57-720-removebg-preview_hjouiw.png"
              alt="Learnix"
              width={120}
              height={41}
              className="learnix-sidebar-logo-img"
            />
          </div>
          <div className="learnix-sidebar-top-spacer" aria-hidden="true" />
        </div>

        {/* Sidebar Navigation Items */}
        <nav className="learnix-sidebar-menu" aria-label="Main navigation">
          {/* Workspace - shown ONLY when user is logged in */}
          {hasUSN && (
            <WorkspaceSidebarItem isOpen={isOpen} onClose={onClose} />
          )}

          {/* Learn - ALWAYS visible */}
          <SidebarLink
            href="/learn"
            onClick={onClose}
            icon={GraduationCapIcon}
            text="Learn"
            tabIndex={isOpen ? 0 : -1}
          />

          {hasUSN && (userRole === "admin" || userRole === "superadmin") && (
            <SidebarLink
              href="/admin"
              onClick={onClose}
              icon={ShieldCheckIcon}
              text="Admin Dashboard"
              className="learnix-nav-admin"
              tabIndex={isOpen ? 0 : -1}
            />
          )}

          <SidebarLink
            href="/articles"
            onClick={onClose}
            icon={FileTextIcon}
            text="Articles"
            tabIndex={isOpen ? 0 : -1}
          />

          <SidebarLink
            href="/resources"
            onClick={onClose}
            icon={FolderIcon}
            text="Resources"
            tabIndex={isOpen ? 0 : -1}
          />

          <SidebarLink
            href="/updates"
            onClick={onClose}
            icon={BellIcon}
            text="Updates"
            tabIndex={isOpen ? 0 : -1}
          />

          <SidebarLink
            href="/materials"
            onClick={onClose}
            icon={BookOpenIcon}
            text="Study Materials"
            tabIndex={isOpen ? 0 : -1}
          />

          <SidebarLink
            href="/qp"
            onClick={onClose}
            icon={ClipboardIcon}
            text="Question Papers"
            tabIndex={isOpen ? 0 : -1}
          />

          <SidebarLink
            href="/learnix-code"
            onClick={onClose}
            logoSrc="/learnix-code-logo.png"
            text="Learnix Code"
            tabIndex={isOpen ? 0 : -1}
          />

          <SidebarLink
            href="/tools"
            onClick={onClose}
            icon={WrenchIcon}
            text="Tools"
            tabIndex={isOpen ? 0 : -1}
          />

          {/* Learn Later - only shown when logged in */}
          {hasUSN && (
            <SidebarLink
              href="/learn-later"
              onClick={onClose}
              icon={BookmarkIcon}
              text="Learn Later"
              tabIndex={isOpen ? 0 : -1}
            />
          )}

          {/* Keep - only shown when logged in */}
          {hasUSN && (
            <SidebarLink
              href="/keep"
              onClick={onClose}
              icon={FolderLockIcon}
              text="Keep"
              tabIndex={isOpen ? 0 : -1}
            />
          )}

          <SidebarLink href="/help" onClick={onClose} icon={InfoIcon} text="Help" tabIndex={isOpen ? 0 : -1} />

          {/* Settings - only shown when logged in */}
          {hasUSN && (
            <SidebarLink
              href="/settings"
              onClick={onClose}
              icon={FiSettings}
              text="Settings"
              tabIndex={isOpen ? 0 : -1}
            />
          )}

        </nav>

        <div className="learnix-sidebar-account">
          {hasUSN ? (
            <div className="learnix-sidebar-account-row">
              <Link href="/profile" className="learnix-sidebar-account-profile" onClick={onClose} tabIndex={isOpen ? 0 : -1}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={account.profileimg || profileFallback}
                  alt=""
                  className="learnix-sidebar-avatar"
                  onError={(event) => { event.currentTarget.src = profileFallback; }}
                />
                <span className="learnix-sidebar-account-copy">
                  <strong>{account.name || "Your account"}</strong>
                  <small>{account.usn || "Signed in"}</small>
                </span>
              </Link>
              <button
                type="button"
                className="learnix-sidebar-logout"
                onClick={handleSignout}
                onMouseEnter={() => logoutIconRef.current?.startAnimation?.()}
                onMouseLeave={() => logoutIconRef.current?.stopAnimation?.()}
                aria-label="Log out"
                title="Log out"
                tabIndex={isOpen ? 0 : -1}
              >
                <LogOutIcon ref={logoutIconRef} size={18} />
              </button>
            </div>
          ) : (
            <Link
              href={typeof getLoginHref === "function" ? getLoginHref() : "/login"}
              onClick={onClose}
              className="learnix-sidebar-login"
              tabIndex={isOpen ? 0 : -1}
            >
              <LogInIcon size={18} aria-hidden="true" />
              <span>Login / Register</span>
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}
