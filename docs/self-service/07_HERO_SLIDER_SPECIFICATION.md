# 07 | Homepage hero slider — functional design

**Status: PROPOSED.** Existing contracts and API validation list HERO and HERO_JUSTICE, not HERO_SLIDER. No slider implementation or deployment is claimed. Extend the structured content model and public block renderer compatibly.

## Design direction

Preserve the premium firm visual language: restrained navy, warm gold, ivory, serif editorial headlines, real approved firm photography and calm transitions. Sample headline concepts (not approved public copy): “Justice today. A stronger tomorrow.”; “Advocacy when it matters most.”; “Expertise. Integrity. Commitment.” Do not publish invented case outcomes, guarantees, statistics or portraits. Use original licensed/approved assets. A single static hero remains a valid configuration.

## Editor experience

Homepage → Hero slider → slide cards with thumbnail, internal name, headline, state, order and quick actions. Add or duplicate; edit headline/media/CTA; drag or use keyboard reorder; toggle enabled; preview all three devices; save draft; review; publish via ordinary release workflow. Show image safe areas and text overlay contrast. Deleting a draft slide must not alter the active public release. Confirm archive of referenced media. Display first-slide fallback preview and warn if no eligible slides exist.

## Proposed shared contract

```ts
interface HeroSlide {
  id: string;                  // stable UUID, not array index
  internalTitle: string;
  eyebrow?: string;
  headline: string;
  description?: string;
  desktopAssetId: string;
  mobileAssetId?: string;
  focalPoint?: { x: number; y: number }; // normalized 0..1
  primaryCta?: { label: string; url: string };
  secondaryCta?: { label: string; url: string };
  alignment: 'left' | 'center' | 'right';
  overlayIntensity: number;   // 0..1, contrast validated
  enabled: boolean;
  displayOrder: number;
  startsAt?: string;
  endsAt?: string;
}
interface HeroSliderContent {
  slides: HeroSlide[];
  autoplay: boolean;           // default false
  intervalMs: number;          // default 8000 if enabled
  transition: 'fade' | 'none';
  showIndicators: boolean;
}
```

Define corresponding Zod schemas, including 1–6 slide design limit (proposed, configurable by ADR), stable unique IDs, normalized order, bounded title/copy lengths, valid dates (start before end), approved image IDs, safe link targets and overlay ranges. Require at least one valid enabled slide for a publishable slider; reject empty/invalid state. Define alt text using existing media metadata with an explicit decorative-image option if appropriate. Validate both API and editor. Use the existing JSON block content storage if compatible; introduce migration only if required by actual schema, preserve old releases.

## Rendering and scheduling

- Add `HERO_SLIDER` to `packages/contracts/src/website.ts`, `apps/api/src/modules/website/website.schemas.ts`, `apps/web/src/components/website/websiteEditorModels.ts`, section editor, and `apps/site/src/components/SiteBlockRenderer.tsx` (inspect existing home renderer before wiring). Update worker snapshot/media collection, release generation, preview and public boundary tests.
- Ensure first slide and primary call to action render in server-generated HTML without JavaScript. Hydration must preserve initial content and avoid layout shifts. Use responsive media sources and reserved aspect ratio; preload first image only, lazy-load subsequent images. Avoid external/private draft asset leakage.
- Default manual navigation. If autoplay enabled, pause on focus/hover, provide pause control, respect reduced motion, avoid forced screen reader announcements on autoplay, and keep keyboard navigation predictable. One slide hides unnecessary controls. All buttons have accessible names. Preserve meaningful text if image fails.
- Scheduling must be decided explicitly: recommended evaluate eligibility at release build time and trigger a verified scheduled publication job when visibility changes. Static releases cannot be assumed to change at wall-clock time without a new release or intentionally approved client-side strategy. Document and test timezone (Africa/Nairobi), worker downtime, start/end boundaries, no eligible slide and rollback. Do not present future schedule as live until verified.

## Compatibility and testing

Existing single HERO and HERO_JUSTICE pages remain valid unchanged. Offer opt-in “Convert to slider” that copies current approved content as first draft slide, retains original version, and requires review. Update preview snapshot normalization and public renderer handling of old and new blocks. Test API reject malformed payload/unauthorized media; create/edit/reorder/disable/duplicate; keyboard and mobile preview; persistence after reload; review permission; frozen snapshot includes only approved content; static rendering and hydration; release failure leaves last verified site; restore old release; accessibility and performance budgets. Acceptance: nontechnical editor prepares an ordinary banner update in five minutes after onboarding; no code or JSON required. This is a target, not measured performance.
