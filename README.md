# Tahoe

A [Millennium](https://github.com/SteamClientHomebrew/Millennium) theme that makes Steam look like a native macOS 26 app.

- **Liquid Glass**: floating sidebar, toolbar and bottom controls that blur and refract what scrolls beneath them. Game artwork continues under the sidebar.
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
- **Store and Community pages are not restyled on macOS.** On Windows and Linux, Millennium attaches to Steam's whole browser. On macOS, version 3.8 attaches to a single page, so it never sees web page requests. `css/webkit.css` is ready for when it can.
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

Write selectors with Steam's readable class names (`.PlayButton`, `.LeftListSizableContainer`): Millennium expands them to the current hashed names. Text over artwork needs `color-scheme: dark` on its container to stay light.

To inspect Steam on macOS, quit it and run `open -a Steam --args -dev -cef-enable-debugging`, then open `http://127.0.0.1:8080` in a Chromium browser. Any local program can use that port, so restart Steam normally afterwards.
