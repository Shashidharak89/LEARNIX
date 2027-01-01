export const privateAcademicCache = "private, no-store";

export function isSharedGuest(user) {
  return String(user?.usn || "").trim().toUpperCase() === "GUEST092025";
}

export function academicAccessStatus(user, { write = false, admin = false } = {}) {
  if (!user) return 401;
  if ((write || admin) && isSharedGuest(user)) return 403;
  if (admin && !["admin", "superadmin"].includes(user.role)) return 403;
  return 200;
}

export function fromOwnedUpdateFolder(publicId, userId) {
  if (typeof publicId !== "string" || !userId) return false;
  const prefix = `updates/${userId}/`;
  return publicId.startsWith(prefix) && /^[\w.-]+$/.test(publicId.slice(prefix.length)) &&
    ![".", ".."].includes(publicId.slice(prefix.length));
}

export function isAcademicFileOrigin(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password && [
    "https://res.cloudinary.com", "https://raw.githubusercontent.com", "https://raw.github.com",
  ].includes(url.origin);
}
