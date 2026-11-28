# Design System (Phase 5) – DRAFT, awaiting user approval

Everything here is **Proposed**. Live version with both themes, a text-size switch, and every component state: `styleguide.html`. Machine-readable values: `tokens.json` (for Figma variables and later for app code).

## Principles
- Simple and quiet: one action colour, plain lists with thin dividers, no shadows, no gradients.
- Numbers are the content: figures are large, tabular, and in rupees with lakh grouping.
- Words first, colour second: every coloured amount also has a sign (− or +) and a label.
- **Red is spending; green is income and savings** (decision 23). Transfers, balances, and people balances (owed to you, held for others) use the normal text colour, so red and green keep a single meaning.
- Light and dark are equal: every token has a value in each theme.

## Colour tokens
| Token | Light | Dark | Use |
|---|---|---|---|
| bg | #F6F7F4 | #0E1512 | Screen background |
| surface | #FFFFFF | #17211C | Inputs, sheets, bars |
| surface-2 | #EEF0EC | #1F2B25 | Tracks, disabled, banners |
| line | #D5DAD4 | #34423B | Dividers (decorative) |
| border-strong | #7D8984 | #6F7D76 | Input borders |
| text | #12211C | #EDF2EE | Main text |
| text-muted | #5A6761 | #9DABA4 | Secondary text |
| primary | #2338C8 | #8E9BFF | The one action colour |
| on-primary | #FFFFFF | #0B1030 | Text on primary |
| primary-soft | #E8EBFB | #1E2656 | Quiet buttons |
| positive | #1C7A52 | #4FC48A | Income and savings (income, rewards, family support, seettu instalments, money set aside) |
| warning (on warning-soft) | #8A5700 on #FBEFD5 | #E8AE45 on #3A2D10 | Due, new category |
| negative (on negative-soft) | #B73A28 on #FBE9E5 | #F08A78 on #40201A | Spending, low safe-to-spend, errors |

**Contrast, checked with a script:** every text pair is at least 4.5:1 (lowest: positive on bg, 4.9:1 in light). Input borders are at least 3:1. Dividers are decorative and not held to a ratio.

## Typography
Bricolage Grotesque (figures and headings) and Instrument Sans (everything else). Sizes in rem so they follow the in-app text-size setting (100/115/130%) and the phone's font scale.

| Style | Size / line | Weight | Use |
|---|---|---|---|
| display | 36 / 1.1 | 700 | Safe-to-spend |
| title-lg | 22 / 1.2 | 700 | Screen titles |
| title | 16 / 1.3 | 700 | Section headings |
| amount | 15 / 1.2 | 700 | Amounts in lists and previews |
| body | 14 / 1.4 | 400 | Normal text |
| body-strong | 14 / 1.4 | 600 | Names in rows |
| secondary | 13 / 1.35 | 400 | Sub-lines |
| caption | 12 / 1.3 | 500 | Smallest text |

Tabular numerals everywhere. Very large amounts (lakhs) step down from display to title-lg so they never overflow.

## Spacing, shape, motion
- Style: **sharper and tighter** (revised at the user's request, decision 21). Small corners, compact rows, less air.
- Spacing: 4, 8, 12, 16, 20, 24, 32, 40, 48 px. Screen gutter 16, section gap 20, list row padding 8 (row height 44).
- Sizes (revised, decision 26): controls look compact, with buttons and fields 40px, small buttons 36px, chips 28px and rows 44px. Every control keeps a tap area of at least 44px through invisible padding, so it stays easy to hit.
- Radius: 4 small, 6 fields and chips, 8 buttons and banners, 12 the Add button, 16 sheet top, pill only for switches.
- Elevation: none. Layers are separated by a 1px line and sheets by a dimmed scrim.
- Motion: 150ms state changes, 220ms sheet; none when "reduce motion" is on.
- Focus: 2px primary ring, 2px offset.

## Components and states
| Component | Variants | States |
|---|---|---|
| Button | Primary (one per screen), secondary, quiet, small, destructive | Default, pressed, disabled, loading |
| Field | Text, amount, select | Default, focused, error (with message), disabled |
| Chip | Default, selected, new category | Default, selected |
| Switch | On, off | On, off |
| Segmented control | 2–3 options | Selected |
| List row | Standard, with action, paid (muted), subcategory (indented) | Default, pressed |
| Amount | Spending (red, −), income or savings (green, + or none for savings), neutral (transfers, balances, people), muted (paid) | – |
| Progress bar | Goal progress | – |
| Category bars | The only chart type | – |
| Month line | Paid dots, due dots, today marker | – |
| Bottom bar | Home, Entries, ＋Add (raised), People, Insights. See "Bottom bar" below | Default, selected, pressed; Add default and pressed |
| Sheet | Grip, title, one primary action | Open |
| Banner | Info, warning | – |
| Toast | With Undo | – |
| Empty state | Title, hint, one action | – |

### Bottom bar (revised, decision 22)
- Bar 58px tall plus the phone's bottom safe area, surface colour, 1px line on top.
- Each item: 20px icon, 12px label always shown, at least 52px tall.
- **Selected** shows three signals together: a soft primary block (44 by 26, 8px corners) behind a tinted icon, primary colour, and a semibold label. It is never colour alone.
- **Pressed:** the block behind the icon darkens slightly.
- **Add:** a 48px square (42px blue inside a 3px ring that cuts into the bar), raised 20px, icon only, accessible name "Add entry".
- Screen readers hear the current page; focus shows a 2px ring.
- Checked at 130% text on a 360px-wide bar: the widest label (Insights) is 57px in a 69px cell, so nothing wraps.

**Tables:** on a phone, tables become list rows (above). **Charts:** only horizontal category bars, goal progress, and the month line. No pie or donut charts.

## Accessibility built in
Contrast as above; 44px tap targets; text scaling; focus ring; colour never alone; reduced motion. **To confirm in Phase 8:** layout at 130% text on a 360px phone, and screen-reader labels for icons.

## Open points for approval
1. Is the look right (chalk and ink, ultramarine blue, the two fonts)? It is carried over from the exploratory mockups, which you did not object to, but you have not formally approved it.
2. The dark theme has not been seen on a real screen yet. Please look at it on your phone.
3. Fonts load from Google Fonts in the style guide; the app will bundle them for offline use.
