# Ads: placement rules

Ads are off until an ad network approves the site (plan: Journey by Mediavine, then Raptive). The slots
already exist in the layout as `<AdSlot>` (`web/src/components/AdSlot.tsx`). One switch controls them all:
with `NEXT_PUBLIC_ADS_ENABLED` unset (the default) they render nothing and take no space, including the
desktop sidebar column. Setting it to `true` brings back every slot at its fixed reserved height, so turning
ads on never makes the layout jump.

## Rules

- The answer comes first. No ad above the first paragraph, form or chart result.
- Every slot reserves its full height before the ad loads, so ads never shift the page (CLS under 0.1).
- Tools (birth chart, calculators) get one slot below the result plus the network's mobile sticky footer.
- Reading pages (horoscopes, placements, compatibility) get in-content slots about every 3 paragraphs and a
  sticky sidebar on desktop.
- No interstitials for visitors arriving from search. Keep ad height well under 30% of a mobile screen.
- Change one setting at a time and judge it on revenue per session, not revenue per page view.

## Slots in place

| Slot id | Placement | Page |
|---|---|---|
| `calc-sidebar` | Sticky sidebar, desktop only | How we calculate |
| `my-chart-below-ahead` | Below the 30-day list | My chart |

## Before turning ads on

Consent banner from a Google-certified consent platform for EU and UK visitors (the network supplies one),
`ads.txt` at the site root, Google Analytics 4 behind consent (Raptive requires it), and the privacy policy
updated to name the ad partner.
