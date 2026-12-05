# Portal redesign — 5 December 2026

Replace the portal repository contents with this folder and redeploy. No backend, database or Android changes are needed.

## What changed

- **Light and dark theme on every portal page.** Use the Light mode / Dark mode button in the top bar. The choice is saved in the browser and applies to every page and open tab. The first visit follows the device setting.
- **Shared top bar and side drawer.** Every page has the same top bar: menu, breadcrumb, theme, Home, user and Log out. The ☰ menu opens a drawer listing the pages available to the signed-in role, so you can move between modules without going back to Home. On the home page the drawer stays open as a sidebar on wide screens. Drawer counts come from the latest home-page refresh.
- **New home page.** A new sign-in screen, plus greeting, live KPI cards, "Needs your attention", a "Money waiting on decisions" summary and quick actions grouped into KM & Benzine, Custody and Admin.
- **Users Management.** Users and Drivers are tabs with search and filters. Add and Edit open in a popup window. A newly generated PIN is shown in the success message so you can pass it on.
- **Clear (×) buttons.** Filter and search fields get a × that clears the field. The audit pages keep their existing ×.

## Files

- `tmx/ui/theme-boot.js` sets the theme before the page draws, so the page never flashes the wrong theme.
- `tmx/ui/tmx-ui.css` holds the design tokens for both themes, the top bar and drawer, and a normalization layer that re-maps each page's existing styles.
- `tmx/ui/shell.js` builds the top bar, the drawer, the theme switching, the clear buttons, and hides the old per-page headers and "← Operations" buttons.
- `index.html`, `users-management.html`, `tmx/users.js` and `tmx/drivers.js` are rewritten, keeping the same API calls and validation.
- All other root pages only gain three lines that load the files above. Their page logic is untouched.

The engineer apps under `/km/` and `/custody/` are not changed.

## Verification

The pages were checked with mock data, in light and dark mode, at desktop (1440 px) and phone (390 px) widths. The checks covered:

- An automated contrast scan of every page, in both themes.
- User and driver add/edit/save popups, validation, theme persistence, and drawer navigation.
- The keyboard: Escape closes the drawer.

Real business writes were not exercised. Check a user save and an audit approval in a preview before you promote it.
