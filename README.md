# Veil

A Chrome extension for creators on X (Twitter). Focus hides the feed, trends, news, who to follow, other people's numbers, your follower counts, Premium analytics stats and the notification badge. Writing mode leaves only the composer and your own posts. Bio feed shows only posts from people whose bio has words you pick, like Founder or CEO, and optionally who live where you pick, like San Francisco.

Works in Chrome and other Chromium browsers (Arc, Brave, Edge). The popup and settings page have light and dark themes.

## Install

1. Download this repo (Code → Download ZIP) and unzip it, or clone it.
2. Open `chrome://extensions` (or `arc://`, `brave://`, `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the `extension` folder.
5. Pin Veil from the puzzle-piece menu and click it to open the popup.
6. Settings: right-click the Veil icon and choose **Options**.

After you edit a file, click the reload arrow on the Veil card in `chrome://extensions`, then reload any open x.com tabs.

## What is where

| Screen | File |
| --- | --- |
| Focus / On, Focus / Off, What Focus hides, Premium analytics | `extension/popup.html`, `popup.css`, `popup.js` |
| Settings / Options page | `extension/options.html`, `options.css`, `options.js` |
| Toggle, Checkbox, Veiled number, Button, icons | `extension/shared/ui.css`, `extension/icons/ui/*.svg` |
| App icon (16, 32, 48, 128 px) | `extension/icons/app/` |
| Inter font (400, 500, 600) | `extension/fonts/` |
| Color, spacing, radius tokens | `extension/shared/tokens.css` |
| Hiding things on x.com | `extension/content/content.js`, `content.css` |
| Shortcuts, Focus when x.com opens | `extension/background.js` |

Settings live in `chrome.storage.sync`, so they follow your Chrome profile. Every switch takes effect right away on open x.com tabs.

## Previewing the pages in a browser

`popup.html?frame` draws the popup as a card. Add `&view=hides`, `&view=analytics` or `&view=bio` for the sub-screens. Serve the `extension` folder over http (`python3 -m http.server --directory extension`), because the icon masks don't load from `file://`. Outside Chrome, settings are kept in `localStorage`.

## Known limits

- **Font.** Inter 4.1 (Regular, Medium, SemiBold) is bundled in `extension/fonts`, from the official rsms/inter release under the SIL Open Font License.
- **x.com markup changes often.** The rules use X's `data-testid` and `aria` attributes. If something stops hiding, `content/content.css` is the place to update.
- **Premium analytics** finds a stat by its label on the analytics page and veils the number next to it. If the label belongs to a chart legend (for example Posts / Replies), Veil blurs the whole chart, blocks its hover tooltip and veils the axis numbers, because the bars would give the number away. A chart is blurred if any of its series is hidden, so Posts blurs along with Replies. X's analytics page wasn't available to test against, so this is best-effort. Unhidden stats show the last value Veil read there. Until it reads one, the value spot is empty.
- **Notification badge: "Show replies to you only".** Veil hides the unread count and the "(3)" in the tab title, and sends the bell to Mentions. It doesn't show a replies-only count yet, because X doesn't expose one.
- **Bio feed** reads author bios from the timeline data X already downloads (content/bios.js runs in the page to see it; nothing is sent anywhere). Home then shows only posts whose author’s bio or name has one of your words and, if you add Locations, whose profile location has one of your places (both must match; an empty list doesn’t filter). Matching is whole words, any case, so “SF” and “San Francisco” are different entries. A post waits, hidden, until its author’s bio arrives. Veil can’t make X send more of these people: it filters what X loads, so scrolling loads more. If X changes its data format, Bio feed may hide everything; turn it off and open an issue.
- **News and sports** hides X’s extra sidebar cards, such as Today’s News and NFL scores. X gives them no stable id, so Veil hides every rounded card in the sidebar except search, trends and who to follow (those have their own switches). If a card you want ever disappears, this switch is the one to turn off.
- **Your followers and following** veils the two counts on your own profile (links to /you/following and /you/followers) and keeps the words. Other people's profiles are unchanged.
- **Premium analytics on the options page.** Clicking the row opens the popup's stat list in place.
