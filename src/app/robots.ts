import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/panel", "/seguimiento/", "/invitacion/", "/api/", "/auth/", "/demo/"] } };
}
