# Link Viewer

Many websites have too many ads triggering on mouse over, scroll or even right click. This extension helps you to view and get the links on the page without interacting or scrolling the page. It is a dynamic editor/tool so you can create your own templates for websites you visit frequently.

## Setup

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this folder

## Features

### Mode Switching

The popup has two tabs at the top — **Viewer** and **Editor** — that you can switch between at any time.

- **Viewer** — Runs the matched config against the active tab and displays the extracted links in a table.
- **Editor** — Manage your site configs: create, edit, and delete selector configurations.

### Viewer

When a config matches the current page URL, the viewer injects the configured CSS selectors into the page and renders a table with two columns:

| Column | Content |
|--------|---------|
| Text   | Link text wrapped in a clickable `<a>` tag, with a truncated href preview below it |
| Image  | Thumbnail from the matched child `img` element (or a dash if none) |

The status bar shows the matched URL pattern or an informational message if no config matches.

### Editor

The built-in config editor lets you manage multiple site configurations stored in `chrome.storage.local` — no need to edit source files.

Each config has the following fields:

| Field | Required | Description |
|-------|----------|-------------|
| URL Pattern | Yes (if Ready) | Page URL to match. Supports `*` wildcards (e.g. `https://example.com/*`) |
| Row Selector | Yes (if Ready) | CSS selector for each row/container element |
| Anchor Selector | No | CSS selector for the link within each row (defaults to the row itself) |
| Text Selector | No | CSS selector for the text element (falls back to anchor text) |
| Image Selector | No | CSS selector for the image element |
| Ready | — | Toggle to mark a config as active. Only **Ready** configs are used by the viewer |

Configs are shown in a list with **Ready** / **Draft** badges. Each entry can be edited or deleted inline.

### URL Pattern Matching

The viewer finds the first **Ready** config whose URL pattern matches the active tab:

- **Wildcard** — Patterns containing `*` are converted to a regex (e.g. `https://shop.example.com/products/*`).
- **Exact / contains** — Patterns without wildcards are compared directly against the page URL.

## Permissions

| Permission | Reason |
|------------|--------|
| `activeTab` | Access the current tab's URL and content |
| `scripting` | Inject the link-extraction function into the page |
| `storage`  | Persist site configs across sessions |
