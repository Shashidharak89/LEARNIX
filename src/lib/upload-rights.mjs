export const rightsDeclarationText = "I confirm that I own this content, have permission to distribute it, or have another valid legal basis for sharing it. I understand that content violating copyright or Learnix's Terms and Conditions may be removed.";

export const copyrightBases = [
  ["self-created", "Self-created"], ["permission", "Published with permission"],
  ["open-license", "Openly licensed"], ["other", "Other valid authorization"],
];

export function parseUploadRights(input, visibility) {
  if ((!input || input.confirmed !== true) && visibility === "private") return { declaration: undefined };
  if (!input || input.confirmed !== true) return { error: "Confirm you have authorization to share this content." };
  const source = typeof input.source === "string" ? input.source.trim() : "";
  const basis = input.basis || "";
  if (source.length > 500 || (basis && !copyrightBases.some(([code]) => code === basis))) {
    return { error: "Enter valid attribution (up to 500 characters) and a valid authorization type." };
  }
  return { declaration: { confirmed: true, source, basis, declaredAt: new Date() } };
}

export function readUploadRights(formData) {
  return {
    confirmed: formData.get("copyrightConfirmed") === "on",
    source: formData.get("copyrightSource") || "",
    basis: formData.get("copyrightBasis") || "",
  };
}

export function appendUploadRights(formData, rights) {
  if (rights?.confirmed) formData.set("copyrightConfirmed", "on");
  if (rights?.source) formData.set("copyrightSource", rights.source);
  if (rights?.basis) formData.set("copyrightBasis", rights.basis);
}

export function newContentUrls(incoming, existing) {
  const urls = (items) => items.map((item) => typeof item === "string" ? item.trim() : item?.url).filter(Boolean);
  const previous = new Set(urls(existing));
  return [...new Set(urls(incoming))].filter((url) => !previous.has(url));
}
