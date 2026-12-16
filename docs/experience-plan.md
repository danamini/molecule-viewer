# Molecule Viewer experience plan

A visitor should be able to find water, inspect its shape, measure the angle and follow oxygen into its nucleus without losing their place. A second path lets a class follow the same descent together at the teacher’s pace.

## Design

Keep the live snowflake as the opening illustration. On wide screens move it to the right so its centre clears the heading. The existing five stops explain scale well, but the molecule stop has no shortcuts. Give it real structure drawings from the library. Use one search field on both screens so a visitor who knows a formula can skip the tour.

Use Big Shoulders Display for specimen names and IBM Plex Sans for controls and explanations. Keep space blue #03050b, panel blue #080c16, ice #e6ebf3, secondary text #a2afc3 and instrument amber #f2b45a. Reserve element and orbital colours for scientific information.

    Wide opening                      Phone viewer
    Heading           Snowflake       Home             Tools
    Journey   Explore                 Library          Scale
    Find a structure                  Name and formula
    Objects — Molecules — ...         3D structure
                                      Four drawing styles
                                      Labels   Spin   Zoom
                                      Details

## Work in order

1. **Keep the selected structure on screen.** Separate autocomplete from structure requests. Cancel obsolete lookups, delayed element dives and pending table builds. Clear old measurements and hover cards on navigation. Verify by switching targets before the first response arrives.
2. **Make discovery direct.** Rank exact symbols, names and formulas ahead of partial names. Include subscript digits, crystals, journeys and particles. Keep arrow selection stable as PubChem responds. Escape must leave suggestions closed. A failed network request must leave local search usable.
3. **Make the model readable.** At 390 px the style selector showed only Clouds. At 1280 px the caffeine label covered part of the molecule and ruler labels collided. Separate the phone controls into rows, give the title its own space and thin ruler labels where needed. Check narrow phones, landscape and desktop with actual WebGL renders.
4. **Give the reader control.** Show progress and allow pause, resume, back and next. Advance on completion of a dive. Stop on manual navigation. Respect reduced motion and keep native button activation separate from global shortcuts. Keep hidden panels out of the tab order.
5. **Recover gracefully.** Offer a retry if the renderer cannot load. Let visitors refit a view without losing the current scale level. Keep drawers mutually exclusive on phones and make Escape dismiss the top layer first.
6. **Verify.** Extend the Chromium suite for the above paths and retain coverage of all structures, measurements, deep dives and external lookup. Compare rendered screens and record any remaining limitations before release.

## v1.0.0 verification and remaining checks

The Chromium suite covers the main paths above, including two overlapping element selections, a delayed PubChem structure, and a paused guide that reaches the Planck length and returns to a proton. It also checks all 66 library structures in four styles.

- Inspected rendered layouts at 320, 390, 844, 915, 980, 1280 and 1440 px wide. At 915 px the camera now fits caffeine between the panels. All four styles fit at 320 px.
- Blocked the entry module once and recovered with Try again. Blocked PubChem suggestions separately and opened ammonia from NH₃.
- Confirmed one continuous wheel gesture stops at the ice. A fresh gesture can continue the descent.
- Pending device verification — check the mobile keyboard, pinch gestures and bottom safe area on physical iOS and Android devices. Chromium touch emulation cannot establish how those behave in each native browser.
