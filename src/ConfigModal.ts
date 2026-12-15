import { App, BasesViewConfig, Modal, Notice, Setting, setTooltip } from "obsidian";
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

    private renderButtonsSection(containerEl:HTMLElement): void {
        containerEl.createEl('h3', {text:'Card buttons'});

        this.buttons.forEach((button, index) => {
            const box = containerEl.createDiv('forum-feed-config-item');
            
            new Setting(box)
                .setName(`Button #${index + 1}`)
                .addDropdown((drop) => {
                    for (const act of this.actions) {
                        drop.addOption(act.id, act.name || act.id);
                    }
                    drop.setValue(button.actionId).onChange((val) => {
                        button.actionId = val;
                    });
                })
                .addText((text) =>
                    text
                        .setPlaceholder('Label override (optional)')
                        .setValue(button.label ?? '')
                        .onChange((val) => {
                            button.label = val.trim() || undefined;
                        })
                )
                .addText((text) => 
                    text
                        .setPlaceholder('Params JSON e.g. {"days": 1}')
                        .setValue(button.params ? JSON.stringify(button.params): '')
                        .onChange((val) => {
                            try {
                                button.params = val.trim()
                                    ? (JSON.parse(val) as Record<string, unknown>)
                                    : undefined;
                            } catch {
                                // ignore incomplete json while user is still typing
                            }
                        })
                )
                .addExtraButton((btn) =>
                    btn
                        .setIcon('trash')
                        .setTooltip('Delete button')
                        .onClick(() => {
                            this.buttons.splice(index, 1);
                            this.renderModal();
                        })
                );
        });

        //add new button
        new Setting(containerEl).addButton((btn) =>
            btn.setButtonText('+ Add Button').onClick(() => {
                const firstAction = this.actions[0];
                if (!firstAction) {
                    new Notice('Create at least one Action first!');
                    return;
                }
                this.buttons.push({
                    id: `draft-btn-${this.buttons.length + 1}`,
                    actionId: firstAction.id
                });
                this.renderModal();
            })
        );
    }

    private saveAndClose(): void {
        const usedActionIds: string[] = [];
        //action ids will change once made real, so we need a mapping to convert
        const idMap = new Map<string, string>();

        //assign clean slug ids to all actions
        for (const action of this.actions) {
            const newId = this.generateUniqueId(action.name, 'act', usedActionIds);
            usedActionIds.push(newId);
            idMap.set(action.id, newId);
            action.id = newId;
        }

        //remap button.actionId links and assign clean slug ids to all buttons
        const usedButtonIds: string[] = [];
        for (const button of this.buttons) {
            button.actionId = idMap.get(button.actionId) ?? button.actionId;

            const linkedAction = this.actions.find((a) => a.id === button.actionId);
            const labelBasis = button.label || linkedAction?.name || 'button';
            const newBtnId = this.generateUniqueId(labelBasis, 'btn', usedButtonIds);
            usedButtonIds.push(newBtnId);
            button.id = newBtnId;
        }
        this.config.set('actions', this.actions);
        this.config.set('buttons', this.buttons);
        new Notice('Saved forum feed actions & buttons.');
        this.close();
    }

    private renderModal(): void {
        const {contentEl} = this;
        contentEl.empty();
        contentEl.addClass('forum-feed-config-modal');

        contentEl.createEl('h2', {text:"Configure forum feed actions & buttons"});
        this.renderActionsSection(contentEl);
        this.renderButtonsSection(contentEl);

        new Setting(contentEl).addButton((btn) =>
            btn
                .setButtonText('Save to base')
                .setCta()
                .onClick(() => {
                    this.saveAndClose();
                })
        );
    }
    
}