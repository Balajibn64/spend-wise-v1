---
name: Spend Wise
description: A personal money manager under a sky-blue header band, where white cards float over the fade, figures are bold Urbanist, one solid sky-blue action colour marks everything to tap, and hatched bars show shares.
colors:
  canvas: "#F1F5F8"
  paper-surface: "#FFFFFF"
  mist-well: "#E7EEF3"
  hairline: "#E3EAF0"
  field-border: "#7A8CA0"
  ink: "#0E1B2B"
  muted-ink: "#4F6075"
  sky-action: "#0B6F93"
  sky-band-end: "#0A7499"
  on-sky: "#FFFFFF"
  sky-wash: "#E3F3F9"
  spend-red: "#C4263F"
  spend-red-wash: "#FCE4E8"
  saving-green: "#0A7A55"
  saving-green-wash: "#DDF3EA"
  amber-due: "#FFB547"
  amber-ink: "#2B1D00"
  overdue-red: "#C92A42"
  on-overdue: "#FFFFFF"
  dot-teal: "#0B7F75"
  dot-marigold: "#F2A90C"
  dot-magenta: "#B5307A"
  dot-peacock: "#0C6E97"
  dot-plum: "#6B3A8E"
  dot-indigo: "#4F57D6"
  dot-orange: "#E8681A"
  tint-teal-bg: "#DDF1F6"
  tint-teal-fg: "#0B6580"
  tint-marigold-bg: "#FFF1D1"
  tint-marigold-fg: "#8A5A00"
  tint-magenta-bg: "#FBE3F0"
  tint-magenta-fg: "#8F1F5E"
  tint-peacock-bg: "#DCEEF6"
  tint-peacock-fg: "#0B5A7C"
  tint-plum-bg: "#EFE4F7"
  tint-plum-fg: "#5A2F78"
  tint-indigo-bg: "#E8E6FB"
  tint-indigo-fg: "#4B3FB0"
  tint-orange-bg: "#FDEBDD"
  tint-orange-fg: "#A4470B"
  dark-canvas: "#0B141D"
  dark-surface: "#14212E"
  dark-well: "#1C2C3B"
  dark-hairline: "#243546"
  dark-field-border: "#5F7890"
  dark-ink: "#E8F0F7"
  dark-muted-ink: "#9DB2C4"
  dark-sky-band: "#0A4A64"
  dark-sky-band-end: "#0A5873"
  dark-sky-action: "#5CC8EE"
  dark-on-sky-action: "#05222E"
  dark-sky-wash: "#12384A"
  dark-spend-red: "#FF8A9B"
  dark-spend-red-wash: "#40202A"
  dark-saving-green: "#4FD3A0"
  dark-saving-green-wash: "#123B30"
  dark-amber-due: "#D9A03A"
  dark-overdue-red: "#A8283D"
typography:
  hero:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  figure:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  screen:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  amount-lg:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  amount:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 800
    lineHeight: 1.4
  body:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  caption:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4
  micro:
    fontFamily: "Urbanist, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: "14px"
  tile: "16px"
  card: "20px"
  floating-card: "22px"
  band: "28px"
  nav: "28px"
  sheet: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  section: "24px"
  screen-bottom: "40px"
components:
  sky-band:
    backgroundColor: "{colors.sky-action}"
    textColor: "{colors.on-sky}"
    typography: "{typography.screen}"
    rounded: "{rounded.band}"
    height: "110px"
  purse:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.floating-card}"
    padding: "16px 18px 10px"
  purse-figure:
    textColor: "{colors.ink}"
    typography: "{typography.hero}"
  purse-currency:
    textColor: "{colors.sky-action}"
    typography: "{typography.hero}"
  month-pill:
    textColor: "{colors.on-sky}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "0 14px 0 12px"
    height: "44px"
  icon-button:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.sky-action}"
    rounded: "{rounded.pill}"
    size: "44px"
  tile:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "14px 16px 12px"
  tile-icon:
    backgroundColor: "{colors.mist-well}"
    textColor: "{colors.muted-ink}"
    rounded: "{rounded.pill}"
    size: "34px"
  tile-spent:
    textColor: "{colors.spend-red}"
    typography: "{typography.amount-lg}"
  tile-saved:
    textColor: "{colors.saving-green}"
    typography: "{typography.amount-lg}"
  group:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
  coin:
    backgroundColor: "{colors.tint-indigo-bg}"
    textColor: "{colors.tint-indigo-fg}"
    rounded: "14px"
    size: "42px"
  coin-sm:
    rounded: "10px"
    size: "32px"
  coin-lg:
    rounded: "{rounded.tile}"
    size: "48px"
  avatar:
    backgroundColor: "{colors.dot-plum}"
    textColor: "{colors.on-sky}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    size: "42px"
  account-row:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "10px 14px"
    height: "58px"
  group-label:
    backgroundColor: "{colors.mist-well}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.micro}"
    padding: "8px 14px"
  spending-row:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "8px 14px"
    height: "62px"
  summary-card:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.amount-lg}"
    rounded: "{rounded.card}"
    padding: "16px"
  duecard-upcoming:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    height: "60px"
  duecard-upcoming-coin:
    backgroundColor: "{colors.amber-due}"
    textColor: "{colors.amber-ink}"
    rounded: "14px"
    size: "42px"
  duecard-overdue:
    backgroundColor: "{colors.spend-red-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    height: "60px"
  duecard-overdue-coin:
    backgroundColor: "{colors.overdue-red}"
    textColor: "{colors.on-overdue}"
    rounded: "14px"
    size: "42px"
  txn-row:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "10px 14px"
    height: "56px"
  tag:
    backgroundColor: "{colors.mist-well}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  tag-category:
    backgroundColor: "{colors.sky-wash}"
    textColor: "{colors.sky-action}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  button-primary:
    backgroundColor: "{colors.sky-action}"
    textColor: "{colors.on-sky}"
    typography: "{typography.amount}"
    rounded: "{rounded.pill}"
    padding: "8px 22px"
    height: "54px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.sky-action}"
    rounded: "{rounded.pill}"
    padding: "8px 22px"
    height: "54px"
  button-quiet:
    backgroundColor: "{colors.sky-wash}"
    textColor: "{colors.sky-action}"
    rounded: "{rounded.pill}"
    padding: "8px 22px"
    height: "54px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.spend-red}"
    rounded: "{rounded.pill}"
    padding: "8px 22px"
    height: "54px"
  button-small:
    backgroundColor: "{colors.sky-action}"
    textColor: "{colors.on-sky}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  field:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
    height: "48px"
  chip:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.sky-wash}"
    textColor: "{colors.sky-action}"
    rounded: "{rounded.pill}"
    height: "44px"
  segmented:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    height: "44px"
  segmented-selected:
    backgroundColor: "{colors.sky-wash}"
    textColor: "{colors.sky-action}"
    rounded: "{rounded.pill}"
    height: "44px"
  bottom-bar:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.muted-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.nav}"
    padding: "8px"
  bottom-bar-active:
    backgroundColor: "{colors.sky-action}"
    textColor: "{colors.on-sky}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "48px"
  add-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-surface}"
    rounded: "{rounded.pill}"
    size: "52px"
  sheet:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "10px 18px 22px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    typography: "{typography.caption}"
    rounded: "16px"
    padding: "12px 16px"
  toast-error:
    backgroundColor: "{colors.spend-red}"
    textColor: "{colors.on-sky}"
    rounded: "16px"
---

# Design System: Spend Wise

## Overview

**Creative North Star: "The Sky Header"**

A bright sky-blue band opens every screen, and white cards float over its lower edge. The system is direction D, the reference-inspired sky-header look, chosen as decision D21 in `docs/decision-log.md`. It supersedes the D20 soft-outline look: no card has an outline, no control has a gradient, and the figures are bold. Hierarchy comes from size, from weight (700 and 800 for the numbers that matter), and from the contrast of white cards against a pale canvas and the saturated band above them.

The band is the brand. It carries the back link and title in white, and on Home the month pill, bell and settings, then a time-of-day greeting, with the white safe-to-spend card straddling its edge. Below that the page is a calm stack of white cards: two Spent and Saved tiles, the Upcoming card, a Spending overview of the top three categories, Accounts, People and savings, Recent entries. Colour identifies small things. A soft tinted rounded square (a coin) marks a category, an entry kind or an account, in the account's hue. Red marks spending and green marks income and savings, and nothing else uses them.

The type is Urbanist, self-hosted, with tabular figures throughout so columns of rupees align. The layout is a single 480px phone column, one-handed and bottom-anchored: a floating white pill bar at the thumb carries navigation, names only the open tab, and holds a dark round Add button.

**Key Characteristics:**
- A sky header band with a 28px rounded bottom on every screen; Home's is taller and holds the greeting.
- White cards with no outline and no shadow, floating on a pale canvas; one soft sky shadow only under the safe-to-spend card.
- One solid action colour, sky blue, for every tappable thing; no gradient on any control.
- Bold figures (800 for amounts, 700 for titles) in Urbanist; hierarchy by size and weight.
- Hatched bars (vertical stripes) are the one decorative texture, and they carry data.
- Coins are soft tinted rounded squares; red and green are reserved for money.
- Light and dark themes share one token set; the band deepens in dark and the action lightens.

## Colors

A cool pale canvas, white paper, and one saturated sky blue that appears as the header, the action colour and the open tab; a small hue palette lives only inside coins, avatars, hatched bars and pie slices.

### Primary
- **Sky Action** (#0B6F93; dark #5CC8EE): the top of the header band's fade, text links, the rupee sign in the hero figure, icon-button glyphs, the focus ring, the caret, primary button fill, the open nav tab and the toggle fill. White on it in light theme, deep teal (#05222E) in dark.
- **Sky Band End** (#0A7499; dark band #0A4A64 to #0A5873): the bottom of the header fade. The band is `linear-gradient(180deg, sky, sky-2)`, a header surface only. In dark the band stays deep (#0A4A64 to #0A5873) while the action colour lightens, and the text on the band remains white.
- **Sky Wash** (#E3F3F9; dark #12384A): quiet buttons, category tags, selected chips and segments, leading icon tiles, text selection.

### Secondary
- **Spend Red** (#C4263F; dark #FF8A9B) on **Spend Red Wash** (#FCE4E8; dark #40202A): spending only. Expense amounts, the Spent figure, a negative safe-to-spend figure, error messages, the danger button, the alert dot. The wash fills the Overdue card and the error box.
- **Saving Green** (#0A7A55; dark #4FD3A0) on **Saving Green Wash** (#DDF3EA; dark #123B30): income and savings only: income, family support, reward and set-aside amounts and the Saved figure.

### Tertiary
- **Amber Due** (#FFB547; dark #D9A03A) with **Amber Ink** (#2B1D00): the Upcoming card's coin, the NEW tag and chip, warning banners and attention rows.
- **Overdue Red** (#C92A42; dark #A8283D) with white text: the Overdue card's coin only.
- **Hue palette, solid** (`--c-*`, theme-independent, each with a paired foreground): Teal #0B7F75, Marigold #F2A90C (ink #2A1B00), Magenta #B5307A, Peacock #0C6E97, Plum #6B3A8E, Indigo #4F57D6, Orange #E8681A (ink #2A1200); the others take white. Used as avatars and the default bar colour (teal). Accounts draw peacock, teal, marigold, plum by order; the wallet is orange.
- **Hue palette, tint** (`--t-*-bg` and `--t-*-fg`, with dark variants): a soft fill for a coin and a darker shade of the same hue for the icon, the hatched bar and the pie slice (Marigold #FFF1D1 / #8A5A00, Teal #DDF1F6 / #0B6580, Magenta #FBE3F0 / #8F1F5E, Peacock #DCEEF6 / #0B5A7C, Plum #EFE4F7 / #5A2F78, Indigo #E8E6FB / #4B3FB0, Orange #FDEBDD / #A4470B). Hues identify and never act: a name, a sign or a label always confirms them.

### Neutral
- **Canvas** (#F1F5F8; dark #0B141D): the app ground; the PWA background colour.
- **Paper Surface** (#FFFFFF; dark #14212E): cards, groups, the safe-to-spend card, nav, sheets, fields, pills, icon buttons.
- **Mist Well** (#E7EEF3; dark #1C2C3B): tag backgrounds, group labels, tile icon circles, the off toggle, pressed rows.
- **Hairline** (#E3EAF0; dark #243546): dividers inside lists, the `wk` lines in the safe-to-spend card, the nav's 1px ring, the sheet grip.
- **Field Border** (#7A8CA0; dark #5F7890): field and off-toggle outlines; 3:1 or better against canvas and surface.
- **Ink** (#0E1B2B; dark #E8F0F7): text, the Add button fill and the default toast.
- **Muted Ink** (#4F6075; dark #9DB2C4): secondary text, captions, inactive nav icons, unselected segments.

### Named Rules
**The Money Colour Rule.** Red marks spending and green marks income and savings. Transfers, lent money, people balances and account balances stay in ink. Every coloured amount also carries a sign or a label; colour is never the only signal.

**The One Action Colour Rule.** Sky blue is the only action colour, applied as a solid fill. It is the header, the primary button, the open tab and the links, and it has no gradient on any control. Amber, red, green and the hues never act as buttons or selection.

**The Band Is Chrome Rule.** The header fade is a surface for the back link, title and Home's top bar only, always with white text on it. It is never a card fill, a chart colour or a button.

**The Small Hue Rule.** A hue is a coin, an avatar, a hatched bar or a pie slice, never a card fill or banner. An account is told apart by the colour of its coin beside its name.

## Typography

**Display Font:** Urbanist (with system-ui, -apple-system, Segoe UI, Roboto, sans-serif), self-hosted from `src/fonts` as two variable woff2 files (latin and latin-ext, weights 400 to 800) so it works offline under the app's same-origin CSP.
**Body Font:** the same family.
**Label/Mono Font:** none. Tabular figures (`font-variant-numeric: tabular-nums`) are on for the whole body.

**Character:** One geometric, friendly sans, set heavy for the numbers and titles and regular for running text. The big figures carry both size and weight; the weights in use are 400, 500, 600, 700 and 800.

### Hierarchy
- **Hero** (800, 2.625rem, 1.05, -0.03em): Safe to spend inside the white card, with the rupee sign in Sky Action; one per screen. A negative figure turns Spend Red.
- **Figure** (800, 2rem, 1.1, -0.025em): the one big amount on a detail screen, such as a category's month total.
- **Screen** (700, 1.875rem, 1.15, -0.02em): screen titles, in white on the band; also Home's greeting.
- **Amount Large** (800, 1.75rem, 1.1, -0.02em): the Spent and Saved figures and the balance on an account or fund summary card.
- **Title** (700, 1.3125rem, 1.2, -0.01em): section headings (h2) such as Spending overview, Accounts and Recent entries.
- **Amount** (800, 1.0625rem): row amounts, always non-wrapping.
- **Body** (400, 1rem, 1.4): the base size; row titles run at 700.
- **Caption** (600, 0.875rem, muted): captions, row sub-lines (500) and day labels.
- **Micro** (600, 0.75rem): tags and group labels.

Sizes are in rem, so the 100 / 115 / 130% text-size setting scales the whole system; layouts must hold at 130% on a 360px phone. The `.sr-only` class hides text visually while keeping it for screen readers (Home's h1).

### Named Rules
**The Heavy Figure Rule.** Figures that matter (Hero, Figure, Amount Large, row amounts) are 800; titles and screen headings are 700. Weight and size together say "important"; muted ink and 400 to 600 weights say "supporting".

**The One Hero Rule.** Only the safe-to-spend card uses the Hero size. Detail-screen amounts step down to Figure (2rem), summary cards and tiles to Amount Large (1.75rem).

## Layout

A single column, `max-width: 480px`, centred, full dynamic viewport height, with a `main` content area scrolling above the floating bottom bar. At 520px and wider the column becomes a 24px-radius device frame with a 1px Hairline border (up to 860px tall) on a tinted backdrop (#D3DDE5 light, #05060E dark). The theme-color meta and the PWA manifest theme colour are Sky Action (#0B6F93); the PWA background is Canvas (#F1F5F8). Screens pad 14px top, 16px sides, 40px bottom. Sibling blocks stack at 12px; sections break at 24px with a 10px gap under the section heading.

Every screen starts with the sky band, drawn behind the first lines by a pseudo-element on the screen wrapper. Its height follows the content: 110px by default, 98px when the screen opens with a title in a top bar (Insights), 132px when it opens with a back link, and 200px on Home. The back link, title and Home's greeting are white; content that follows floats over the band's lower edge, and a title on the band gets 40px beneath it so the first card overlaps the curve.

Home reads top to bottom as: a top bar on the band (month pill at left; round white bell and settings buttons at right); a greeting ("Good morning", then "Your money right now"); the white safe-to-spend card with its Bank and cash, Still to pay, Held for others and Set aside lines; two Spent and Saved tile cards; the Upcoming and Overdue cards; a Spending overview group of the top three categories with hatched bars and shares; an Accounts group (bank and cash rows, then a "Kept separate" label row and the wallet); a "People and savings" group of three rows (Owed to you, Held for others, Emergency fund with a thin hatched bar); Recent entries as one group of two-line rows. Insights reads: title with month navigator on the band, the Spent and Saved tiles, a sparkle sentence naming the biggest category's share, then a "Where it went" section opening with a Bars and Pie switch and either the hatched category list or the donut with its legend rows. Lists live inside white groups with 1px Hairline dividers between rows. Row minimums: spending-overview rows 62px, account rows 58px, entry rows 56px, category rows 60px, other rows 52px, due cards 60px.

Tap targets are at least 44px on rows, buttons, links, chips, icon buttons and month arrows, with invisible hit areas extending small controls (toggle, links, banner actions) to meet it. The only breakpoints are the 520px frame and `prefers-reduced-motion`, which switches off all animation and transitions.

### Spacing scale
4, 6, 8, 10, 12, 14, 16, 18, 20, 24 and 40px, as used. The frontmatter names the steps the layout reaches for most.

## Elevation & Depth

Flat cards on a pale canvas, with the header band and the floating nav as the only lifted surfaces. Cards, groups, tiles, rows and icon buttons have no outline and no shadow; they read as white against the canvas and against the band. A soft sky shadow lifts exactly one card, the safe-to-spend card. Floating layers (nav, sheet, toast, device frame) carry their own diffuse shadows.

### Shadow Vocabulary
- **Floating card** (`box-shadow: 0 10px 28px -16px rgba(11,111,147,.5)`; dark `0 0 0 1px var(--line)`): the safe-to-spend card only.
- **Nav** (`0 6px 20px -12px rgba(14,27,43,.5), 0 0 0 1px var(--line)`): the floating bottom bar.
- **Sheet** (`0 -12px 32px -12px rgba(14,27,43,.3)`; dark `0 -8px 24px -12px rgba(0,0,0,.6)`): bottom sheets.
- **Toast** (`0 12px 24px -10px rgba(0,0,0,.5)`): the toast.
- **Frame** (`0 30px 60px -30px rgba(20,23,43,.5)`): the device frame at 520px and wider.
- **Toggle thumb** (`0 1px 3px rgba(0,0,0,.3)`): the on-state thumb only.

### Named Rules
**The Flat Card Rule.** Cards, groups, tiles and rows take no outline and no shadow (`--shadow-card` is a zero shadow). The sky shadow belongs to the safe-to-spend card; the nav keeps its own. No hard offset shadows.

**The Apart Rule.** Money that is not in the total (the Amazon Pay wallet) sits under its own "Kept separate" label inside the Accounts group, with an orange coin and a note ("Rewards, not in the total"). Separation is shown by the label and position, not by a different container.

## Shapes

Round and friendly: cards and groups 20px, tiles 16px, the safe-to-spend card 22px, fields and controls 14px, banners and toasts 16px, the entry box 20px, the device frame 24px, the header band's bottom corners, the floating nav and the sheet's top corners 28px, and a full pill (999px) for buttons, chips, segments, tags, toggles, icon buttons, the month pill and the nav tabs. A nested surface steps its radius down by the inset.

The **coin** is the category, entry-kind and account mark: a soft tinted rounded square (14px at 42px; 10px at 32px; 16px at 48px) holding a stroke icon in the darker shade of the same hue, with no rim. Account rows use a coin in the account's hue with a bank, cash or wallet icon. The status coins on Upcoming and Overdue use a solid amber or red fill in the same rounded-square shape. The **avatar** is a 42px solid circle with the person's initial. The Spent and Saved tiles carry a 34px round Mist Well icon holding an outward arrow. The pie legend uses a 12px rounded-square swatch.

**Hatching** is the texture of data: every bar is vertical stripes (2px stroke, 5px period) with the unfilled track at 25% opacity, in a hue colour (teal by default, a category's dark tint where a category is named). Bars are 20px tall, 12px thin, 4px under row sub-lines. A hatch is never grey and is used only inside a bar.

Icons are one stroke family, outline only, drawn at the stroke weight each context sets: 1.7 in coins and nav tabs, 1.8 on icon buttons, 1.9 on tile icons and the month pill, 2 in chevrons and buttons, 2.2 on the Add plus. The only dashed edge in the product is the file-drop target in the import wizard.

## Components

### Sky band (signature)
- **Style:** a gradient from Sky Action to Sky Band End, top to bottom, with 28px rounded bottom corners, behind the first content of every screen. White text only. Home adds a month pill (a 44px pill, 16% black tint with a 1px white ring, white text, calendar icon) and round white icon buttons with sky glyphs; other screens put a white back link (chevron plus name) or a white title here.
- **Insights variant:** the month navigator is a white pill with ink text and 44px arrow buttons, right-aligned on the band.

### Safe-to-spend card
- **Shape and fill:** white Paper Surface, 22px radius, no outline, the floating card shadow, padding 16px 18px 10px, floating over the band's lower edge.
- **Content:** a "Safe to spend" caption, then the Hero figure in Ink with its rupee sign in Sky Action (Spend Red whole when negative), then up to four label-and-value lines separated by Hairline rules: Bank and cash, Still to pay this month (minus), Held for others (minus), Set aside (minus). The last two appear only when above zero. Labels are muted at 600; values at 700.

### Spent and Saved tiles
- **Style:** two equal white cards (20px radius, 14px 16px 12px padding, 12px gap). A 34px round Mist Well icon with an outward arrow and the name in muted 600 sit above an Amount Large figure; only the figure is coloured, Spend Red for Spent and Saving Green for Saved. On Insights the tiles show the caption only, without the icon.

### Spending overview and hatched rows
- **Style:** a white group of up to three rows, each a coin, the category name at 700, a hatched bar in the category's dark tint sized by its share (minimum 2%), and the share at 800 on the right. A "Insights" link at the heading's right opens the full screen.

### Account rows
- **Shape:** a flat row inside the Accounts group, 58px minimum, 10px 14px padding, 12px gap, 1px divider between rows, pressed state Mist Well. The whole row is a button with an aria-label of name and balance.
- **Content:** a 42px coin in the account's hue with its bank, cash or wallet icon, the name at 700 with a caption sub-line, the balance at 800 as the loudest thing, and a chevron. Balances stay in ink. A "Kept separate" group label (Micro, muted, on Mist Well with hairlines above and below) precedes the wallet.

### Summary cards (account and fund)
- **Style:** a plain white card (20px radius, 16px padding) stacking a caption (the name), the balance at Amount Large, and a caption note. The account summary adds a two-column In this month / Out this month block between 1px lines and is a button that opens the balance check. The fund card carries the hatched bar to the goal percentage.

### Coins and avatars
- **Coin:** soft tinted rounded square with centred stroke icon; a category's colour and icon come from its main category (starter hues: Food marigold, Transport peacock, Bills indigo, Festival magenta, Health teal, Shopping plum, Other orange; custom names hash into the seven); a subcategory wears its main category's colour with its own icon. Income teal, family support plum, reward marigold, transfer indigo, lending peacock, seettu plum, set-aside teal.
- **Avatar:** a person's initial in a solid hue taken by list order, white or ink as the hue requires.
- **Tags:** pill tags in the Add screen's parsed-entry preview: neutral (Mist Well, muted) for the account, Sky Wash with sky text for the category, Amber for NEW.

### Upcoming and Overdue cards
- **Shape:** 20px radius, no outline, overflow clipped. The header is a full-width 60px button: a 42px status coin, a headline at 600 with a smaller sub-line, and an open/close chevron.
- **Upcoming:** white card with an Amber Due coin (Amber Ink icon). **Overdue:** Spend Red Wash card with an Overdue Red coin (white icon). Both keep Ink text.
- **List:** opening reveals a flat list on the card's own colour, separated by a line in 22% of the text colour, each row carrying its amount and a small primary Pay button.

### Entry rows
- **Layout:** a soft tinted coin with the category's icon (or the kind's icon for transfers, rewards and fund moves), then the title at 700, truncated on one line, with a caption meta line beneath it. The amount at 800 sits right-aligned. Minimum height 64px; 1px divider; rows live inside a white group and are buttons with a Mist Well pressed state.
- **Amount colour:** expenses in Spend Red with a minus; income, family support and reward in Saving Green with a plus; set-aside in green; transfers, lending and everything else in muted ink.

### Insights: Bars and Pie
- **Sentence:** a sparkle icon in Sky Action beside one line ("Food is 72% of what you spent.") under the tiles.
- **Switch:** the segmented control, two equal pills ("Bars", "Pie") above the chart; Bars is the default. Unselected is white with a 1px Hairline ring and muted text; selected is Sky Wash with a 1.5px Sky Action ring and sky text.
- **Bars:** a white group of category rows, each a coin, the name at 700, a "n% of spending" sub-line (with "n inside" when it has subcategories) and the amount with a chevron, above a 12px hatched bar in the category's dark tint, sized by its share (minimum 2%). Subcategory rows indent to 66px.
- **Pie:** a 210px donut with "Spent" and the total in the centre (800), category slices in their dark tints, and below it a white group of legend rows (12px rounded-square swatch, name, share, amount, chevron to the category).

### Buttons
- **Shape:** pill, 54px minimum height, 22px side padding, weight 800, 1.5px transparent border, 8px icon gap with an 18px stroke icon. Small variant: 44px, 16px padding, 0.9375rem.
- **Primary:** solid Sky Action fill, on-sky text. **Secondary:** transparent, 1.5px Sky Action border and text. **Quiet:** Sky Wash fill, sky text. **Danger:** transparent, 1.5px Spend Red border and text. Buttons never sit on a hue fill.
- **States:** pressed scales to 0.98 and dims to 94% brightness over 150ms; disabled drops to 42% opacity. Focus is a 2px Sky Action outline offset 2px. Links are sky at 700 with a 44px hit area. A row-options control is a 44px round icon-only button.

### Inputs and fields
- **Style:** Paper Surface fill, 1.5px Field Border, 14px radius, 48px minimum height, 10px 14px padding. Selects hide the native arrow and draw a 7px chevron in muted ink. Labels sit above at 700 in muted ink.
- **Focus:** the border turns sky with a 2px sky outline. **Error:** a 500 Spend Red message below the field. The amount field is 1.5rem at 700.
- **Entry box (Add screen):** 2px Sky Action border, 20px radius, 112px minimum height, 1.1875rem text at 600.
- **Toggle:** a 50 by 30px pill, sky when on, a Mist Well fill with a field-border ring and field-border thumb when off.

### Chips
- **Style:** pills, 44px tall, white with a 1px Hairline ring, ink text at 700. Selected is Sky Wash with a 1.5px Sky Action ring and sky text. The NEW chip is amber. Chip rows wrap, or scroll horizontally with edge-to-edge bleed.

### Bottom bar
- **Style:** a floating white pill (28px radius, nav shadow) inset 14px from the sides and 8px above the bottom margin, padding 8px, holding four tabs (Home, Entries, People, Insights) around the centre Add button.
- **Tabs:** a 21px stroke icon in muted ink with its name visually hidden; only the open tab shows its name, as a solid Sky Action pill with on-sky text, padding 0 18px.
- **Add button:** a 52px solid Ink circle with a Paper Surface 24px plus (stroke 2.2), in the centre on every main screen; scales to 0.94 when pressed.

### Sheets and toast
- **Sheet:** Paper Surface, 28px rounded top corners, up to 92% of the column, padding 10px 18px plus the safe-area inset. A 42 by 5px grip in Hairline, a title, and a 44px round close button. It rises 28px with a fade over 220ms on a 46% ink scrim (62% black in dark); Escape and scrim tap close it.
- **Toast:** an Ink bar (16px radius) above the nav, 600 text, an underlined Undo action. The error toast is Spend Red with white text (deep rose #3A0B15 text in dark).

### Banners, progress and empty states
- **Banner:** white, 16px radius, 12px 14px padding, with a sky 700 action; the warn variant is Amber.
- **Progress bar:** the hatched bar, teal by default or a category's dark tint, on a 25%-opacity hatch track.
- **Empty state:** a large coin, a title, a muted 30ch hint, and an optional action, centred with 56px top padding.

### Screen entry
- Each main screen is a `main` landmark. Motion is small and follows iPhone habits, on one spring curve (`cubic-bezier(.32,.72,0,1)`): a main tab fades in over 260ms; a screen opened from another (a detail or sub page) slides in 26px from the right over 360ms, and going back slides in from the left; a sheet slides up from the bottom over 420ms and slides away over 240ms when dismissed; the bottom bar is drawn once for the whole app, so the open tab's pill and label grow and shrink between tabs (380ms) and the tapped icon bounces; the Home figures count up from nothing over 650ms; pressed buttons, chips, icon buttons and nav icons sink to 95% and spring back; new entry cards pop in; bars reveal left to right over 800ms; Reduced-motion removes all of it, and the counting is skipped too. Screen titles are h1, section headings h2.

## Do's and Don'ts

### Do:
- **Do** open every screen with the sky band and white text on it, sized by its first content (110, 98, 132 or 200px), and let the first white card overlap its curve.
- **Do** colour every amount by the Money Colour Rule: Spend Red for expenses, Saving Green for income and savings, ink or muted ink for transfers, lending, people and balances, and always with a sign or label.
- **Do** keep cards, groups and tiles white and flat (no outline, no shadow), with radii on the scale: 14, 16, 20, 22, 28px and the pill.
- **Do** keep Safe to spend as the only Hero-size figure, in the white floating card, with its subtraction lines as the working.
- **Do** fill every action with solid Sky Action (`var(--primary)`): primary buttons, the open tab, links; show selection as Sky Wash with a sky ring.
- **Do** show every account as a row with a tinted rounded-square coin in the account's hue, and every category or entry kind as a coin where an identity is needed.
- **Do** draw bars hatched, in a hue, and size chart colours from the dark tint (`hueFg`) so they read on white and on dark.
- **Do** set the figures that matter at 800 and titles at 700 in Urbanist; let size and weight carry the hierarchy.
- **Do** give every control a 44px target, an accessible label on icon-only buttons, a visible 2px sky focus ring, an h1 per screen inside the `main` landmark, and `.sr-only` for headings that stay unseen (the nav's hidden tab names stay readable to screen readers).
- **Do** use the tokens and classes in `styles.css` (`var(--primary)`, `var(--negative)`, `var(--r-card)`, `.ink`, `.neg`) instead of inline colour, type or shape styles; eslint warns on them.
- **Do** keep text readable at 130% scale; size in rem and let rows grow.

### Don't:
- **Don't** use red or green for decoration, status chrome or buttons; red outside money appears only for Overdue, errors, destructive actions and the alert dot, and green only for income and savings.
- **Don't** add a second action colour or a gradient on any control; amber, a hue, red or green never behave like a button or a selected state.
- **Don't** put the band's gradient on a card, banner, chart or button, or put ink text on the band.
- **Don't** fill a card, account row or banner with a hue; an account is a coin beside its name.
- **Don't** put white text on marigold or orange, or ink text on teal, magenta, peacock, plum or indigo solids; use each hue's paired foreground.
- **Don't** add outlines or shadows to cards, tiles or rows, use hard offset shadows, or add any coloured glow beyond the floating card's soft sky shadow.
- **Don't** flood a status card with amber or red; the status lives in the coin, and Overdue gets only the red wash.
- **Don't** add tag chips or a second row of badges to entry rows; the coin, two lines of text and the amount are all they carry.
- **Don't** use solid grey or solid colour bars where a hatched bar belongs.
- **Don't** use emoji or glyph characters as icons, mix in a second icon family, or use dashed lines for anything but the empty file-drop target.
- **Don't** count the Amazon Pay wallet in the bank-and-cash figure; it stays under "Kept separate".
- **Don't** use a second typeface or light (300 and below) weights for figures.
