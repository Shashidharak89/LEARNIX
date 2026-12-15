const categories = {
  materials: "Study materials",
  qp: "Question papers",
  updates: "Updates",
  resources: "Resources",
  admin: "Administration",
};
const adminPages = new Set(
  "contributions contact database feedbacks help page-visits payments phone-otp qp resources searches study-materials tools updates users works coding user-activities qp-api-tester".split(
    " ",
  ),
);

export function describeVisit(path) {
  if (path === "/")
    return {
      pagePath: "/",
      pageName: "Homepage",
      resourceType: "Home",
      activityType: "visit",
    };
  if (typeof path !== "string" || path.length > 160) return null;
  if (
    /^\/admin\/(?:resources\/(?:subjects|topics|works)|users\/(?:deleted|joined))$/.test(
      path,
    )
  ) {
    return {
      pagePath: path,
      pageName: path.slice(7).replaceAll("/", " / "),
      resourceType: "Administration",
      activityType: "visit",
    };
  }
  const match =
    /^\/(materials|qp|updates|resources|admin)(?:\/([\w-]+))?(?:\/([a-f\d]{24}))?$/.exec(
      path,
    );
  if (!match) return null;
  const [, section, child, id] = match;
  const resourceType = categories[section];
  let resourceId;
  if (child) {
    if (
      section === "materials" &&
      /^\d{1,4}-\d{1,4}-(official|external)-\d{1,4}$/.test(child) &&
      !id
    )
      resourceId = child;
    else if (section !== "admin" && /^[a-f\d]{24}$/.test(child) && !id)
      resourceId = child;
    else if (child === "subject" && id && ["resources", "qp"].includes(section))
      resourceId = id;
    else if (
      id ||
      !(section === "admin"
        ? adminPages.has(child)
        : ["filter", "compiled", "share", "upload"].includes(child))
    )
      return null;
  }
  return {
    pagePath: path,
    pageName:
      child && !resourceId ? resourceType + " / " + child : resourceType,
    resourceType,
    resourceId,
    activityType: resourceId ? "open" : "visit",
  };
}
