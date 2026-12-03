# Information architecture

> **Public-site specification status:** this document defines target behavior and does not establish current completeness or live deployment. Use [CURRENT_RELEASE_STATE.md](../CURRENT_RELEASE_STATE.md) for evidence and [the current roadmap](../docs/38_PRODUCT_READINESS_SELF_SERVICE_ROADMAP_2026-12-02.md) for delivery order.


## Public routes
- `/` Home
- `/about`
- `/practice-areas`
- `/practice-areas/:slug`
- `/team`
- `/team/:slug`
- `/insights`
- `/insights/:slug`
- `/contact`
- optional campaign landing pages `/campaign/:slug`

## Home narrative
Hero → firm introduction → partner leadership → trust metrics → practice areas → media/insights → broader team → testimonials → consultation → footer.

## CMS

Organize Website Studio around the editor's tasks: Overview, Homepage, Pages, Our People, Practice Areas, Insights & News, Media Library, Navigation, Enquiries, Publishing, Settings, and Website Help. Use direct actions such as “Change homepage banner” alongside structured content areas. The proposed multi-slide hero manager belongs under Homepage and is not currently implemented.

The current content-management surface also includes structured pages, media, professionals, practice areas, testimonials, forms, leads, SEO, navigation, publishing, and settings. Keep the intended navigation aligned with permissions and actual workspace availability.
Website & Growth → Pages, Media, Professionals, Practice Areas, Testimonials, Forms, Leads, SEO, Navigation, Redirects, Publishing, Analytics, Settings.
