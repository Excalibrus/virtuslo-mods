# Changes

## 0.1.1 — 21 December 2026

- VirtuSlo Nearby: the Country column shows the flags again. Sauce's flag pictures are found
  under `/pages/deps/flags/`, as the window lives under `/mods/` (`pages/src/nearby.mjs`).

## 0.1.0 — 19 December 2026

The first version, from Sauce for Zwift's Nearby and Groups windows at Sauce's commit 134a54a
(14 December 2026).

Changed in Sauce's files, VirtuSlo Nearby:

- `pages/src/nearby.mjs`
  - Sauce's modules (`common.mjs`, `fields.mjs`) are imported from Sauce itself, `/pages/src/…`.
  - Sauce's error reporting (`Common.enableSentry()`) is left out.
  - Columns and sort are kept under `virtuslo-nearby-*` keys, apart from Sauce's Nearby; the
    move of Sauce's older sort setting is left out, as this window never had one.
  - Links to Sauce's profile, Watching and Analysis windows and its default avatar point at
    `/pages/…`.
  - New column **Category** (`vs-category`), on by default right after Name: the rider's
    category in the VirtuSlo race of their Zwift event; sorts by category number.
  - The window loads our data (`/current-zones` of the VirtuSlo API) when it opens, again before
    and at each start and when a rider isn't known, and shows a status line while it hasn't
    loaded.
  - A Category filter: only riders in the ticked categories (and, ticked, those not entered)
    show, while the watched rider is in one of our events; the watched rider always stays. The
    settings page draws a tick per category of our races on Zwift now, one per name.
- `pages/nearby.html`: its own settings key, the title "VirtuSlo Nearby", the VirtuSlo logo,
  Sauce's scripts and styles from `/pages/…`, `css/virtuslo.css`, the status line; Sauce's web
  app manifest link left out.
- `pages/nearby-settings.html`: its own settings key, the title, the logo, Sauce's files from
  `/pages/…`, `css/virtuslo.css`; the ticks **VirtuSlo categories**; Sauce's "Only same category"
  labelled "Only same Zwift pen", as it means Zwift's pens.

Changed in Sauce's files, VirtuSlo Groups:

- `pages/src/groups.mjs`
  - Sauce's modules are imported from Sauce itself, `/pages/src/…` and `/shared/sauce/…`.
  - Sauce's error reporting (`Common.enableSentry()`) is left out.
  - Settings are kept under `virtuslo-groups-settings-v1` and the zoom under its own key, apart
    from Sauce's Groups; the move of the older zoomed position is left out.
  - Links to Sauce's profile page and its blank avatar point at `/pages/…`.
  - While the watched rider is in one of our Zwift events, each group's ring is drawn from our
    categories, sliced by share, in our category colours; riders without a category are left out.
    In the zoomed view each rider's ring is the colour of their category, none without one.
    Outside our events the rings are Zwift's pens, as in Sauce.
  - Our ring isn't blended with what's behind the window, as Sauce's is, so darker categories
    (Emerald, Sapphire, Amethyst) keep their colours over the game.
  - The window loads our data (`/current-zones`) when it opens, as Nearby does, and shows a
    status line while it hasn't loaded.
- `pages/groups.html`: its own settings key, the VirtuSlo title and logo, Sauce's scripts,
  styles and zoom-out icon from `/pages/…`, `css/virtuslo.css`, the status line; Sauce's web app manifest link
  left out.
- `pages/groups-settings.html`: its own settings key, the title, the logo, Sauce's files from
  `/pages/…`.

New files: `pages/src/virtuslo.mjs`, `pages/css/virtuslo.css`, `pages/images/logo.png`,
`manifest.json`, `package.json`, `test/`, `README.md`, `NOTICE`, this file.
