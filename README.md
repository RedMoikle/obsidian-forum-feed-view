# Forum Feed

Forum Feed is an Obsidian Bases view that presents notes as compact forum-style cards.

Each card shows the note title, selected properties, a rendered Markdown preview, and optional custom action buttons. It is useful for feeds such as project trackers, reading queues, watchlists, audits, and task boards. The project was based on Obsidian's [official plugin template repo](https://github.com/obsidianmd/obsidian-sample-plugin)

![Forum Feed preview](images/preview.png)

## AI Disclosure
This has been an early exploration into typescript by me, a python developer. I have used copilot to assist with this project, since I needed this tool for my own self-organisation. The below readme and styles.css were mostly AI generated, and while learning the language I have been asking copilot for guidance on overall direction and best practices for typescript plugins.

## Features

- Card-based layout for all notes returned by a Base query
- Rendered Markdown previews
- Property badges for the columns enabled in the Base view
- Compact previews with expandable full content
- Separate controls for long notes
- Clickable note titles and internal Markdown links
- Custom action buttons
- Inline JavaScript, vault JavaScript files, Obsidian commands, Templater templates, and QuickAdd choices
- Button-specific parameter overrides
- Desktop and mobile support

## Requirements

Forum Feed requires Obsidian 1.10.0 or newer.

Templater and QuickAdd actions require their respective community plugins to be installed and enabled. Inline JavaScript and JavaScript files run inside Obsidian and can access the local vault through the provided action context.

> [!WARNING]
> **Only use scripts and `.base` configurations from sources you trust.** Forum Feed buttons can execute JavaScript code with access to your vault and system environment. A malicious or poorly written script may read, modify, or delete your data. Prefer scripts that you create yourself and review every script before attaching it to a button.

## Installation

### Install with BRAT

1. Install and enable **BRAT** from **Settings** > **Community plugins** > **Browse**.
2. Open **Settings** > **BRAT**.
3. Select **Add Beta plugin** and enter `RedMoikle/obsidian-forum-feed-view`.
4. Add the plugin, then enable **Forum Feed** under **Settings** > **Community plugins**.

BRAT can also check for updates to the plugin.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release.
2. Create a folder named `forum-feed` inside `.obsidian/plugins/`.
3. Copy the downloaded files into that folder.
4. Reload Obsidian.
5. Enable **Forum Feed** under **Community plugins**.

## Create a Forum Feed view

1. Open or create a `.base` file.
2. Add a view.
3. Select **Forum Feed** as the view type.
4. Configure the Base query and visible properties normally.
5. Open the Forum Feed view options and enable **Show "Configure actions" button**.
6. Select **Configure actions** in the view toolbar to open the configuration modal.

The configuration button is hidden by default. The toggle is a setting for each Forum Feed view.

## Configuration

Use the **Configure actions** modal to manage the actions and buttons stored in the `.base` view configuration. Changes are not written to the Base until you select **Save to base**.

### Define reusable actions

In the **Reusable actions** section, select **+ Add action**. For each action, configure:

- **Action name**: The name shown when choosing an action for a button.
- **Lucide icon**: Optional default icon.
- **Engine**: The kind of operation to run.
- **Target**: JavaScript code, a vault file path, an Obsidian command ID, a Templater template path, or a QuickAdd choice name, depending on the selected engine.
- **Default params (JSON)**: Optional JSON values passed to the action.

Actions can be reused by multiple buttons. Use the trash icon to remove an action.

### Add card buttons

In the **Card buttons** section, select **+ Add Button**. Choose an action for the button, then optionally set:

- **Label override**: Replaces the action name shown on the card.
- **Icon override**: Replaces the action's default icon.
- **Button params override (JSON)**: Values that override or extend the action's default parameters.

Button parameters are merged over action parameters before the action runs. Each button appears in the footer of every card in the view. Use the trash icon to remove a button.

Select **Save to base** to save both sections. Unsaved modal edits are discarded if you close the modal without saving.

### Configuration format

The modal stores the configuration as two arrays in the view:

- `actions` defines the reusable operations.
- `buttons` places those operations on cards.

For example, the following action is equivalent to creating an action named “Copy Link”, choosing the **Inline JS** engine, and entering this code in **Target**:

```json
{
  "name": "Copy Link",
  "icon": "link",
  "engine": "js-inline",
  "target": "await ctx.copyLink(); ctx.notice('Link copied');"
}
```

The modal generates unique action and button IDs when saving. The stored action fields are:

| Field | Required | Description |
| --- | --- | --- |
| `id` | Generated | Unique action identifier |
| `name` | Yes | Human-readable action name |
| `icon` | No | Lucide icon name |
| `engine` | Yes | Action engine |
| `target` | Yes | Code, file path, command ID, template path, or QuickAdd choice name |
| `params` | No | Parameters made available to the action |

Stored buttons have this shape:

```json
{
  "actionId": "act-copy-link",
  "label": "Copy link",
  "icon": "link",
  "params": {
    "example": true
  }
}
```

The modal generates a unique button `id` when saving. Button fields include:

| Field | Required | Description |
| --- | --- | --- |
| `id` | Generated | Unique button identifier |
| `actionId` | Yes | ID of an action in `actions` |
| `label` | No | Label override |
| `icon` | No | Lucide icon override |
| `params` | No | Parameter overrides for this button |

Button parameters are merged over action parameters before the action runs.

## Action engines

> [!WARNING]
> JavaScript actions can run arbitrary code in Obsidian. Only enable inline code or JavaScript files that you have created or obtained from a trusted source. Review the complete script before using it, especially scripts shared in downloaded bases or repositories.

### Inline JavaScript

Use `js-inline` to run JavaScript directly from the view configuration.

The script receives an `ctx` object:

| Member | Description |
| --- | --- |
| `ctx.app` | Obsidian app instance |
| `ctx.file` | Current card's `TFile` |
| `ctx.params` | Merged action and button parameters |
| `ctx.notice(message)` | Show an Obsidian notice |
| `ctx.getProp(key)` | Get a frontmatter property |
| `ctx.setProp(key, value)` | Set or replace a frontmatter property |
| `ctx.setProps(updates)` | Set or replace multiple frontmatter properties |
| `ctx.addTag(tag)` | Add a tag |
| `ctx.removeTag(tag)` | Remove a tag |
| `ctx.copyLink()` | Copy the note's Markdown link |
| `ctx.createNote(path, frontmatter, body)` | Create a Markdown note |

Inline scripts can use `await` directly.

### JavaScript file

Set `engine` to `js-file` and `target` to the vault-relative path of a JavaScript file:

```json
{
  "id": "run-script",
  "name": "Run script",
  "icon": "square-terminal",
  "engine": "js-file",
  "target": "Scripts/forum-action.js",
  "params": {
    "example": true
  }
}
```

JavaScript files receive the same `ctx` object as inline scripts.

### Obsidian command

Set `engine` to `command` and `target` to an Obsidian command ID:

```json
{
  "id": "toggle-bookmark",
  "name": "Toggle bookmark",
  "icon": "bookmark",
  "engine": "command",
  "target": "bookmarks:add"
}
```

The card's note is temporarily opened in a tab while the command runs, then the previous tab is restored.

### Templater

Set `engine` to `templater` and `target` to the vault-relative path of a Templater template.

Templater must be installed and enabled.

### QuickAdd

Set `engine` to `quickadd` and `target` to the name of a QuickAdd choice.

QuickAdd must be installed and enabled. The action's merged parameters are passed to the QuickAdd choice.

## Property display

The property badges use the property order and display names selected in the Base view toolbar. Missing values and falsy values are omitted.

The note title is always shown separately and `file.basename` and `file.name` are excluded from the property badge row.

## Markdown and interaction

- Markdown previews are rendered using Obsidian's Markdown renderer.
- Internal wikilinks and standard links are clickable.
- Middle-clicking a note title or internal link opens the target in a new tab.
- Long previews start compact and expand in stages.
- Card bodies longer than the medium expanded limit receive a **Show full note** control.
- Empty notes display an **Empty note** placeholder.

## Development

Requirements:

- Node.js 18 or newer
- npm

```bash
npm install
npm run dev
npm run build
npm run lint
```

During development, copy or symlink the plugin folder into a test vault's `.obsidian/plugins/forum-feed/` directory. Use **Reload app with plugins** or restart Obsidian after rebuilding.

Release artifacts are:

- `main.js`
- `manifest.json`
- `styles.css`

Do not commit `node_modules/` or generated build output.

## Privacy

Forum Feed does not send vault data to external services or collect telemetry. Actions that invoke JavaScript, Templater, QuickAdd, or external integrations operate according to those features and their own plugins.

## Contributing

Contributions and bug reports are welcome.

1. Fork the repository.
2. Create a focused branch.
3. Make and test your change.
4. Open a pull request with a clear description and any relevant screenshots.

Issues: [https://github.com/RedMoikle/obsidian-forum-feed-view/issues](https://github.com/RedMoikle/obsidian-forum-feed-view/issues)

## License

Forum Feed is licensed under the [MIT License](LICENSE).

Copyright (c) 2026 Michael Stickler
