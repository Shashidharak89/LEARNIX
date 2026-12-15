// Run after a webpack production build. Network responses are isolated fixtures.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

async function verify() {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
  });
  const row = {
    activityId: "test-visit",
    userId: "a".repeat(24),
    userName: "Ada",
    userRole: "user",
    timestamp: new Date().toISOString(),
    pageName: "Homepage",
    resourceType: "Home",
    activityType: "visit",
  };
  try {
    for (const width of [375, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      const queries = [];
      await page.addInitScript(() => {
        localStorage.setItem("role", "admin");
        localStorage.setItem("token", "fixture");
        localStorage.setItem("usn", "TEST");
      });
      await page.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (url.hostname !== "learnix.test") return route.abort();
        if (url.pathname === "/admin/user-activities")
          return route.fulfill({
            contentType: "text/html",
            body: await readFile(".next/server/app/admin/user-activities.html"),
          });
        if (url.pathname.startsWith("/_next/static/"))
          return route.fulfill({
            path: join(
              ".next/static",
              url.pathname.slice("/_next/static/".length),
            ),
          });
        if (url.pathname === "/api/admin/user-activities") {
          queries.push(url);
          return route.fulfill({
            json: url.searchParams.has("summary")
              ? {
                  total: 1,
                  unique: 1,
                  today: 1,
                  latest: row,
                  users: [],
                  resources: [],
                  types: [],
                }
              : { items: [row], cursor: "more" },
          });
        }
        return route.fulfill({
          json: {
            success: true,
            user: { name: "Test Admin", role: "admin", usn: "TEST" },
          },
        });
      });
      await page.goto("https://learnix.test/admin/user-activities");
      await page.getByRole("button", { name: "Ada", exact: true }).waitFor();
      assert.ok(
        await page
          .locator(".activities")
          .evaluate(
            (el) => el.getBoundingClientRect().right <= window.innerWidth,
          ),
      );
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.waitForFunction(
        () =>
          !document.querySelector(".activities section:last-child button")
            .disabled,
      );
      await page.getByLabel("User name or ID").fill("Ada");
      await page.getByRole("button", { name: "Apply filters" }).click();
      await page.getByRole("button", { name: "Ada", exact: true }).click();
      await page
        .getByRole("heading", { name: "User activity profile" })
        .waitFor();
      assert.ok(
        queries.some((url) => url.searchParams.get("search") === "Ada"),
      );
      assert.ok(queries.some((url) => url.searchParams.has("cursor")));
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
verify().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
