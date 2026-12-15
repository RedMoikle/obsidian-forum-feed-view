import { App, BasesViewConfig, Modal, Setting } from "obsidian";
import { ActionEngine, FeedActionConfig, FeedButtonConfig } from "./types";

export class FeedConfigModal extends Modal {
    private actions: FeedActionConfig[];
    private buttons: FeedButtonConfig[];

    constructor(app:App, private config:BasesViewConfig) {
        super(app);
        // Load existing arrays from the .base file
        const savedActions = this.config.get('actions');
        const savedButtons = this.config.get('buttons');

        this.actions = Array.isArray(savedActions)
            ? JSON.parse(JSON.stringify(savedActions)) as FeedActionConfig[]
            : [];
        this.buttons = Array.isArray(savedButtons)
            ? JSON.parse(JSON.stringify(savedButtons)) as FeedButtonConfig[]
            : [];
    }

    onOpen(): void {
        this.renderModal();
    }
    onClose(): void {
        this.contentEl.empty();
    }

    private generateUniqueId(name: string, prefix: string, existingIds: string[]): string {
        // 1. Convert "Mark Reviewed!" -> "mark-reviewed"
        const slug = name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric runs with a single hyphen
            .replace(/^-+|-+$/g, '');    // Strip leading or trailing hyphens

        const baseId = slug ? `${prefix}-${slug}` : `${prefix}-item`;

        // 2. If there is no clash, use the clean slug directly!
        if (!existingIds.includes(baseId)) {
            return baseId;
        }

        // 3. Only append a timestamp if that ID is already taken
        return `${baseId}-${Date.now()}`;
    }

    private renderActionsSection(containerEl:HTMLElement): void {
        containerEl.createEl('h3', {text: "Reusable actions"});

        this.actions.forEach((action, index) => {
            const box = containerEl.createDiv('forum-feed-config-item');
            //row 1: Name, icon, engine, delete
            new Setting(box)
                .setName(`Action #${index + 1}`)
                .addText((text) =>
                    text
                        .setPlaceholder('Action name (e.g. Snooze)')
                        .setValue(action.name)
                        .onChange((val) => {
                            action.name = val;
                        })
                )
                .addText((text) =>
                    text
                        .setPlaceholder('Lucide icon (e.g. rotate-cw-fading-clock)')
                        .setValue(action.icon ?? '')
                        .onChange((val) => {
                            action.icon = val.trim() || undefined;
                        })
                )
                .addDropdown((drop) =>
                    drop
                        .addOption('js-inline', 'Inline JS')
                        .addOption('js-file', 'Vault JS file')
                        .addOption('command', 'Obsidian command')
                        .addOption('templater', 'Templater template')
                        .addOption('quickadd', 'QuickAdd choice')
                        .setValue(action.engine)
                        .onChange((val) => {
                            action.engine = val as ActionEngine;
                        })
                )
                .addExtraButton((btn) => 
                    btn
                        .setIcon('trash')
                        .setTooltip('Delete action')
                        .onClick(() => {
                            this.actions.splice(index, 1);
                            this.renderModal();
                        })
                );
            // row 2: Target & default params JSON
            new Setting(box)
                .setName('Target & default params (JSON)')
                .addTextArea((area) =>
                    area
                        .setPlaceholder('Code snippet, file path (JS script/Templater template), command ID or choice name (QuickAdd)')
                        .setValue(action.target)
                        .onChange((val) => {
                            action.target = val;
                        })
                )
                .addText((text) =>
                    text
                        .setPlaceholder('{"days": 7}')
                        .setValue(action.params ? JSON.stringify(action.params) : '')
                        .onChange((val) => {
                            try {
                                action.params = val.trim()
                                    ? (JSON.parse(val) as Record<string, unknown>)
                                    : undefined;
                            } catch {
                                //ignore incomplete json while user is still typing
                            }
                        })
                );
        });

        // "+ Add action" button
        new Setting(containerEl).addButton((btn) =>
            btn.setButtonText("+ Add action").onClick(() => {
                this.actions.push({
                    id:`draft-act-${this.actions.length+1}`,
                    name: 'New action',
                    icon: 'zap',
                    engine: 'js-inline',
                    target: 'ctx.notice(`Clicked ${ctx.file.basename}`);'
                });
                this.renderModal();
            })
        )
    }

    private renderModal(): void {
        const {contentEl} = this;
        contentEl.empty();
        contentEl.addClass('forum-feed-config-modal');

        contentEl.createEl('h2', {text:"Configure forum feed actions & buttons"});
        this.renderActionsSection(contentEl);
        // section 1: reusable actions
        contentEl.createEl('h3', {text:"Reusable actions"});

        
    }
    
}