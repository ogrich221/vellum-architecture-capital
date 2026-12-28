import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

function publicPageRouter() {
  const root = createRootRoute({ staticData: { sitemap: false } });
  const home = createRoute({ getParentRoute: () => root, path: "/", staticData: { sitemap: true } });
  const auth = createRoute({ getParentRoute: () => root, path: "auth", staticData: { sitemap: false } });
  const reset = createRoute({ getParentRoute: () => root, path: "reset-password", staticData: { sitemap: false } });
  const privateLayout = createRoute({ getParentRoute: () => root, id: "_authenticated", staticData: { sitemap: "exclude-subtree" } });
  // Even an accidentally included child must not override a private ancestor.
  const account = createRoute({ getParentRoute: () => privateLayout, path: "account", staticData: { sitemap: true } });
  const admin = createRoute({ getParentRoute: () => privateLayout, path: "admin", staticData: { sitemap: true } });
  return createRouter({ routeTree: root.addChildren([home, auth, reset, privateLayout.addChildren([account, admin])]) });
}

describe("Public sitemap", () => {
  it("lists public content and excludes sign-in, reset, account and admin pages", () => {
    expect(sitemapStaticPaths(publicPageRouter())).toEqual(["/"]);
  });
  it("uses the official site address without inventing a last-modified date", () => {
    const xml = sitemapXML("https://zorventacapital.click", [{ path: "/" }]);
    expect(xml).toContain("<loc>https://zorventacapital.click/</loc>");
    expect(xml).not.toContain("<lastmod>");
  });
});
