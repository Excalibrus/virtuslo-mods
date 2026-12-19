# VirtuSlo Mods

> **Built on [Sauce for Zwift](https://www.sauce.llc/products/sauce4zwift/) by Sauce LLC.**
> Sauce does all the real work: it reads the game, runs these windows and draws them. The two
> windows here are Sauce's own Nearby and Groups windows with a few VirtuSlo additions, and Sauce
> loads them as mods. Thank you, Sauce, for the app and for making it open to mods.
> If you find Sauce useful, consider [supporting it](https://www.sauce.llc/products/sauce4zwift/).
> These mods are not made or supported by Sauce LLC: please send questions about them to
> VirtuSlo, not to Sauce.

Two extra windows for Sauce for Zwift that show each rider's category in the VirtuSlo race you
are riding, as the [VirtuSlo website](https://virtuslo.racing) shows it.

| VirtuSlo Nearby | VirtuSlo Groups |
|---|---|
| ![VirtuSlo Nearby: the riders around you, with a Category column](docs/images/nearby.png) | ![VirtuSlo Groups: each group's ring in our category colours](docs/images/groups.png) |

*The screenshots are from a real VirtuSlo race, with made-up rider names and teams.*

Released under the same licence as Sauce for Zwift, the GNU GPL v3 (see [LICENSE](LICENSE) and
[NOTICE](NOTICE)). Sauce's code in it is © Sauce LLC.

## Install

1. Install [Sauce for Zwift](https://www.sauce.llc/products/sauce4zwift/) and open it once.
2. On this page, press **Code → Download ZIP** and unzip it.
3. In your **Documents** folder (on some computers "My Documents"), make a folder named
   **SauceMods** if it isn't there yet.
4. Put the unzipped folder into SauceMods and name it **virtuslo-mods**:
   ```
   Documents
   └── SauceMods
       └── virtuslo-mods
           ├── manifest.json
           └── pages
   ```
   `manifest.json` must be directly inside `virtuslo-mods`, not one folder deeper.
5. Restart Sauce. If it asks about the new mod, allow it; otherwise turn on **VirtuSlo Mods** in
   Sauce's settings, under Mods.
6. In Sauce's windows list, add **VirtuSlo Nearby**, **VirtuSlo Groups** or both.

**To update:** download the ZIP again, replace the `virtuslo-mods` folder, and restart Sauce. Your
window settings stay.

**To remove:** delete the `virtuslo-mods` folder and restart Sauce.

## VirtuSlo Nearby

Sauce's Nearby window, the live table of the riders around you, with one more column,
**Category**, right after Name.

- It shows only in our races.
- A rider with no category shows **Not entered** if they are in our event, and an empty cell
  otherwise.
- Sorting by Category puts Diamond first and "Not entered" last.
- Like any Sauce column, it can be turned off or moved in the window's settings.

### Show only some categories

![The VirtuSlo categories filter in Nearby's settings](docs/images/settings-filter.png)

Open the window's settings (the cog) and tick categories under **VirtuSlo categories**. Only
riders in a ticked category show; **Not entered** shows riders in our event who aren't entered.
Nothing ticked shows everyone.

The ticks are the categories of our races on Zwift now (from 3 hours ago to 3 hours ahead), so
they change from race to race. A name used by two races, such as Diamond, is one tick. A name you
tick stays ticked for the next race that has it. With none of our races on Zwift, the settings say
"No VirtuSlo race on Zwift now".

![Nearby with only Ruby ticked](docs/images/nearby-filter.png)

- The filter works only while you ride one of our races. Anywhere else the table is as usual.
- You always stay in the table, whatever your category.
- Sauce's own **Only same category** is called **Only same Zwift pen** here, because it means
  Zwift's pens A–E, not our categories.

Quicker: type a category into the filter box in the header (`Ruby`, or `Diamond|Ruby` for both).
That box searches every column, so a rider whose name contains the word shows too.

## VirtuSlo Groups

Sauce's Groups window, the line of rider groups with the gaps between them. In Sauce, each
group's ring shows the Zwift pens (A–E) of its riders.

- While the rider you watch is in one of our races, every ring shows **our categories**
  instead, sliced by share, in our category colours. A group of 10 Diamond and 4 Ruby riders is
  71 % light blue and 29 % red.
- Riders without a category (not entered, free riders, another event) are left out of the ring.
- Click a group to zoom in: each rider's ring is the colour of their category.
- Outside our races every ring is Zwift's pens, exactly as in Sauce.

![VirtuSlo Groups zoomed in on one group](docs/images/groups-zoomed.png)

Both windows keep their own settings, so they don't change Sauce's own Nearby and Groups windows.

## Which category a rider has

Both windows work it out from the Zwift event the rider is in: our website knows the Zwift event
of every start.

- A rider in our event has the category of their start. One who joined the wrong zone keeps the
  category of their own start.
- Two of our categories in one Zwift pen (Diamond and Ruby both in A, say) are told apart: the
  category comes from each rider's own entry, not from the pen.
- A rider in our event who isn't entered on our website has no category.
- A rider in no Zwift event, or in an event that isn't ours, has no category.

## What it asks our website, and when

One request, `GET https://api.virtuslo.racing/api/current-zones`, with no sign-in and nothing
about you or the riders around you. The answer is every start of our races from 3 hours ago to 3
hours ahead: its Zwift event, its category, and its riders' Zwift IDs.

A window asks:

- when it opens;
- every 2 minutes while one of those starts is still ahead, and once more at each start, so a
  rider moved to another category before the start shows the new one;
- when a rider near you is in a Zwift event it doesn't know, or in ours but not listed (a late
  entry): at most once a minute, and for the same event or rider at most every 10 minutes.

If our website can't be reached, there are no categories and the window says
"VirtuSlo data not loaded, retrying". It tries again every minute. Once it has loaded, the last
data stays until a reload works.

## For developers

- `pages/src/nearby.mjs`, `pages/nearby.html`, `pages/nearby-settings.html`,
  `pages/src/groups.mjs`, `pages/groups.html` and `pages/groups-settings.html` are Sauce's files
  with our changes, each listed at the top of the file and in [CHANGES.md](CHANGES.md).
- `pages/src/virtuslo.mjs` (our data, the rings and the category filter, shared by both windows)
  and `pages/css/virtuslo.css` (the category tag and the filter's ticks) are new.
- Sauce's own modules and styles are loaded from the running Sauce (`/pages/…`), not copied.
- Tests: `npm test` (Node 20 or newer, nothing to install). They run on a saved answer of
  `/current-zones` in `test/fixtures/`, with riders' Zwift IDs replaced.
- The tag, the rings and their colours follow the VirtuSlo website's category tag (its decision
  D325). When the website's tag changes, change `virtuslo.css` and `categoryPaint()` to match.
- The filter's ticks are built from `/current-zones` each time the settings open, one per name as
  the website shows it (`GELS - Diamond` → Diamond, accents and case ignored). The ticked names are
  the setting `vsCats`; a ticked name the watched rider's race doesn't have changes nothing.
