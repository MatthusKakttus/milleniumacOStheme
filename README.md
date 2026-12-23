# Tahoe

A [Millennium](https://github.com/SteamClientHomebrew/Millennium) theme that makes Steam look like a native macOS 26 app.

- **Liquid Glass**: floating sidebar, toolbar and bottom controls that blur and refract what scrolls beneath them. Game artwork continues under the sidebar.
- **Store and Community too**: their pages become native cards, lists and controls, in the same colours as the client.
- **Light and dark**: follows the macOS appearance and switches live.
- **System look**: San Francisco, your accent colour, macOS traffic lights, switches, menus and a System Settings style preferences window.

## Install (macOS)

```sh
git clone https://github.com/MatthusKakttus/milleniumacOStheme
ln -s "$PWD/milleniumacOStheme" "$HOME/Library/Application Support/Steam/Steam.AppBundle/Steam/Contents/MacOS/millennium/themes/Tahoe"
```

Then choose **Tahoe** in Millennium's Themes settings. JavaScript must be allowed for themes: without it, the theme stays dark and the glass is a plain blur.

## Options

| Option | Values |
|---|---|
| Appearance | Automatic, Light, Dark |
| Accent colour | System, Steam blue |
| Liquid Glass refraction | On, or a plain blur that is lighter on the GPU |
| Reduce transparency | Solid surfaces instead of glass |

## Limits

- **macOS only for now.** The window layout targets Steam's Mac title bar. Windows and Linux would need their own window controls and toolbar rules, and are untested.
- **Store and Community pages need Millennium 3.9 or later on macOS.** Version 3.8 cannot inject into web pages there ([#1050](https://github.com/SteamClientHomebrew/Millennium/pull/1050) fixed it).
- **Artwork keeps its own colours on web pages.** Sale pages, profile backgrounds and publisher banners stay as their authors made them, with light text on top.
- **The checkout is styled with CSS alone.** Millennium runs no theme scripts there, so a part of the page that Valve adds or renames keeps its dark colours. Pages outside Steam's own sites, such as PayPal, are not styled at all.
- **The glass cannot show your desktop.** Steam's main window is opaque on macOS, so glass refracts Steam's own content.
- **Big Picture is left alone.** It is a separate controller interface and would need its own stylesheet.

## How it works

| File | Role |
|---|---|
| `js/recolor.js` | Rewrites the colours in Steam's stylesheets in place as `light-dark()` pairs, so nothing needs regenerating when Steam updates |
| `js/lens.js` | Builds an SVG displacement map per glass control for the refraction |
| `js/menus.js` | Keeps focus in the main window while a tab menu is open, so the cursor stays a hand, and rounds notifications while Steam is active |
| `js/selectors.js` | Rewrites the class lists Millennium generates as plain selectors, which Chromium can index, so scrolling stays smooth |
| `js/tabs.js` | Slides the title bar selection from one tab to the next |
| `js/main.js` | Tracks window focus, page type, sidebar width and artwork behind the sidebar |
| `css/tokens.css` | Colours, materials and type |
| `css/controls.css` | Buttons, switches, menus, traffic lights |
| `css/shell.css`, `css/library.css` | Main window |
| `css/dialogs.css`, `css/friends.css` | Settings and dialogs, friends and chat |
| `js/web.js` | Entry point for Store, Community and other Steam web pages |
| `js/web-recolor.js` | Recolours a page's stylesheets, and keeps the result for the session so later pages open without a delay |
| `js/web-shape.js` | The colour rules that only web pages need: neutral greys, flat gradients, rounder corners |
| `js/web-marks.js` | Finds the buttons, cards and artwork of pages whose class names are generated, and marks them with `data-tahoe-*` for the stylesheets |
| `css/webkit.css` | Type, controls and windows on web pages |
| `css/web/store.css`, `css/web/community.css` | Parts of the Store and Community sites |

Write selectors with Steam's readable class names (`.PlayButton`, `.LeftListSizableContainer`): Millennium expands them to the current hashed names. Text over artwork needs `color-scheme: dark` on its container to stay light.

To inspect Steam on macOS, quit it and run `open -a Steam --args -dev -cef-enable-debugging`, then open `http://127.0.0.1:8080` in a Chromium browser. Any local program can use that port, so restart Steam normally afterwards.
