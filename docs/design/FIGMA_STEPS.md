# Figma steps (for a first-time user, free plan)

Purpose: bring the approved Spend Wise screens into Figma and link them into a prototype. You do the Figma work; the HTML files do the heavy design work. Items marked **check** are things I could not confirm for the free plan and you should verify in Figma before relying on them.

## What you have
- `styleguide.html`: every colour, size and component, in both themes.
- `tokens.json`: the exact values.
- `hifi-1.html`, `hifi-2.html`, `hifi-3.html`: all 41 screens, light and dark.
- `prototype.html`: the working click-through to copy the flows from.

## Step 1: Set up the file
1. Sign in to Figma and create a new **Design file** called "Spend Wise".
2. Make two pages: **Light** and **Dark**. (Reason: see the note on variables below.)
3. Fonts: Figma includes Google Fonts. Pick **Bricolage Grotesque** (bold) and **Instrument Sans** (regular, medium, semibold). No install needed.

## Step 2: Add the colours
1. Open `tokens.json`. For each colour in the `light` list, create a **colour style** (select a rectangle, click the style button in the Fill section, then "+"). Name each one like the token: `bg`, `surface`, `text`, `primary`, and so on.
2. Repeat on the Dark page with the `dark` values. If your plan lets you use **variables with Light and Dark modes**, use those instead, so one component works in both themes. **Check:** the free plan may limit the number of modes; if it does, keep two pages as in Step 1.
3. Make text styles from the `type` list in `tokens.json` (display, title-lg, title, amount, body, body-strong, secondary, caption). Sizes in the file are in rem, where 1rem = 16px (so 0.875rem = 14px).

## Step 3: Build the few components first
Build each once, as a **component**, with Auto layout, then reuse it everywhere. In this order:
1. Button: primary, secondary, quiet, small (40px and 36px tall, 8px corners).
2. Field: 40px tall, 6px corners, 1.5px border in `border-strong`.
3. List row: 44px minimum, 8px padding top and bottom, a divider line below.
4. Chip: 28px tall, 6px corners.
5. Bottom bar: 58px tall, five items, the raised Add button (48px).
6. Sheet: 16px top corners, a grip, a title.

The style guide page shows each one with its states.

## Step 4: Get the screens in
Two ways. Try A first, and fall back to B.
- **A. Import from the web page (may save a lot of time).** Figma has community plugins that turn a web page into editable layers; `html.to.design` is one I know of. **Check:** whether its free allowance covers the number of screens, and how clean the result is. Open `hifi-1.html` in Chrome, show one theme only, and import. Expect to tidy the layers.
- **B. Rebuild by hand.** Make a frame 390 by 844 for each screen, named with its ID (for example "H1 Home"), and assemble it from your components, copying the layout from the HTML pages.

Start with the screens for the main journeys below, not all 41.

## Step 5: Link the prototype
1. Select a frame, open the **Prototype** tab, drag the small circle from a button or row to the frame it opens, and set **On click, Navigate to**.
2. For sheets (Transfer, Seettu amount, Add repayment, New category, Listening), use **Open overlay**, positioned at the bottom.
3. For Back, use **Navigate back**.
4. Set the starting frame to H1 Home.

## The journeys to link first
1. Quick spend: Home, Add, Save, Home.
2. Voice entry: Add, Listening, back to Add.
3. Seettu instalment: Home, Due soon, Seettu amount, Save.
4. Repayment: People, Ravi, Add repayment.
5. Balance check: Home, Accounts, Check a balance.
6. Import: Settings, Import data, the five steps.
7. Theme: link the same frames on the Dark page.

## Step 6: Test it
Use **Present** (top right), and try it on your phone with the Figma mobile app. Watch for: any tap that goes nowhere, text that overflows at the 390 width, and the dark page matching the light one.

## Limits to know
- The free plan limits how many design files you can have, and the Figma connector for Claude is very limited (a few calls a month). So the review loop is: you export PNGs of frames and share them in the session, and I check them against the design system.
- `prototype.html` is the better test of real behaviour (numbers change, undo works). The Figma prototype is for presenting and handing off.
