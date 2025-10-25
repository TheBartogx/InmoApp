import { Router } from "express";
import { seoRedirect, seoPage, sitemapIndex, sitemapProperties, shortRedirect, ogDefault } from "../controllers/seo.controller";

const router = Router();

router.get("/public/seo/:id", seoRedirect);
// SEO-friendly page path: /public/{city}/{neighborhood}/{type-amb-slug-id}
router.get("/public/:city/:neighborhood/:rest-:id", seoPage);
// Short link → SEO redirect
router.get("/p/:code", shortRedirect);
// Default OG image
router.get("/og-default.png", ogDefault);

router.get("/sitemap.xml", sitemapIndex);
router.get("/sitemap/properties-:page.xml", sitemapProperties);

export default router;
