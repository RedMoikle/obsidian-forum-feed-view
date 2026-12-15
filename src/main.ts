import {
	Plugin, BasesView, QueryController, setIcon, BasesEntry, 
	getFrontMatterInfo, Keymap, MarkdownRenderer,
} from 'obsidian';
import { FeedButtonConfig, FeedActionConfig} from './types';
import { ActionRunner } from './ActionRunner';
import { FeedConfigModal } from './ConfigModal';

const VIEW_TYPE = 'forum-feed';

class ForumFeedView extends BasesView {
	readonly type = VIEW_TYPE;
	private containerEl: HTMLElement;
	private runner: ActionRunner
	private medium_height: number
	constructor(controller:QueryController, parentEl:HTMLElement) {
		super(controller);
		this.containerEl = parentEl.createDiv({cls: 'forum-feed-container'});
		this.runner = new ActionRunner(this.app)
		this.medium_height = 1000;
	}

	public onDataUpdated(): void {
		this.containerEl.empty();

		//show configuration buttons if toggle is enabled
		if (this.config.get('showConfigButton') === true) {
			const toolbarEl = this.containerEl.createDiv('forum-feed-toolbar');
			const configBtn = toolbarEl.createEl('button', {
				cls: 'forum-feed-config-btn',
				attr: {'aria-label': "Configure actions & buttons"}
			});
			setIcon(configBtn, 'settings');
			configBtn.createSpan({text: "Configure actions"});
			configBtn.addEventListener('click', () => {
				new FeedConfigModal(this.app, this.config).open();
			});
		}

		for (const group of this.data.groupedData) {
			for (const entry of group.entries) {
				void this.renderCard(entry);
			}
		}
	}
	private async renderCard(entry:BasesEntry): Promise<void> {
		const cardEl = this.containerEl.createDiv({cls: 'forum-feed-card'});
		const headerEl = cardEl.createDiv({cls: 'forum-feed-card-header'});

		//title
		const titleEl = headerEl.createEl('h3', {
			text: entry.file.basename,
			cls: 'forum-feed-card-title'
		});

		titleEl.addEventListener('click', (evt: MouseEvent) => {
			void this.app.workspace.openLinkText(entry.file.path, '', Keymap.isModEvent(evt));
		});
		// Middle-click (catch on mousedown before Electron's autoscroll intercepts it)
		titleEl.addEventListener('mousedown', (evt: MouseEvent) => {
			if (evt.button === 1) {
				evt.preventDefault();
				evt.stopPropagation();
				void this.app.workspace.openLinkText(entry.file.path, '', true);
			}
		});

		//properties
		this.renderProperties(cardEl, entry);

		//body text calculation
		const rawContent = await this.app.vault.cachedRead(entry.file);
		const {contentStart} = getFrontMatterInfo(rawContent);
		const bodyText = rawContent.slice(contentStart).trim();

		const previewExcerpt = bodyText.split('\n').slice(0, 12).join('\n').slice(0,1000); // limit preview to first 12 lines or 1000 chars
		const hasMoreContent = bodyText.length > previewExcerpt.length;
		
		const contentEl = cardEl.createDiv('forum-feed-body is-rendered-markdown');
		

		// make internal [[wikilinks]] inside rendered markdown clickable
		contentEl.addEventListener('click', (evt:MouseEvent) => {
			const target = evt.target as HTMLElement;
			const linkEl = target.closest('a.internal-link');
			if (linkEl) {
				evt.preventDefault();
				const href = linkEl.getAttribute('data-href');
				if (href) {
					void this.app.workspace.openLinkText(href, entry.file.path, Keymap.isModEvent(evt));
				}
			}
		});
		// Handle middle-click on internal [[wikilinks]] inside rendered Markdown
		contentEl.addEventListener('mousedown', (evt: MouseEvent) => {
			if (evt.button === 1) {
				const target = evt.target as HTMLElement;
				const linkEl = target.closest('a.internal-link');
				if (linkEl) {
					evt.preventDefault();
					evt.stopPropagation();
					const href = linkEl.getAttribute('data-href');
					if (href) {
						void this.app.workspace.openLinkText(href, entry.file.path, true);
					}
				}
			}
		});

		//Helper to either render the compact except or full body
		const renderContent = async (markdown: string) => {
			contentEl.empty();
			if (!markdown) {
				contentEl.createEl('em', {text:'Empty note', cls: 'forum-feed-empty'});
				return;
			}
			await MarkdownRenderer.render(this.app, markdown, contentEl, entry.file.path, this);
		};

		//render the compact excerpt first and apply the 110px compact clamp
		await renderContent(previewExcerpt);
		contentEl.addClass('is-compact-clamped');

		//check the actual rendered pixel height OR whether text was sliced.
		const isOverflowingCompact = hasMoreContent || contentEl.scrollHeight > 110;

		// expand/collapse controls only added if needed

		if (isOverflowingCompact) {
			let isExpanded = false;
			let isFullyExpanded = false;
			const toggleButton = headerEl.createEl('button', {
				cls: 'forum-feed-toggle-button',
				attr: {'aria-label': 'Expand note'}
			});
			setIcon(toggleButton, 'chevron-right');

			//bottom button for very tall notes (hidden unless needed)#
			const fullToggleButton = cardEl.createEl('button', {
				text: 'Show full note',
				cls: 'forum-feed-full-button is-hidden',
			});

			//Scroll the card back into view when its top is clipped by the view's scrollport.
			const scrollToCardTop = () => {
				let scrollParent: HTMLElement | null = cardEl.parentElement;
				while (scrollParent) {
					const overflowY = window.getComputedStyle(scrollParent).overflowY;
					if (
						(overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
						scrollParent.scrollHeight > scrollParent.clientHeight
					) {
						break;
					}
					scrollParent = scrollParent.parentElement;
				}

				const cardTop = cardEl.getBoundingClientRect().top;
				const scrollportTop = scrollParent
					? scrollParent.getBoundingClientRect().top + scrollParent.clientTop
					: 0;
				if (cardTop < scrollportTop) {
					cardEl.scrollIntoView({behavior: 'smooth', block: 'start'});
				}
			};

			const updateMediumClamp = () => {
				if (isFullyExpanded) {
					contentEl.removeClass('is-medium-clamped');
					fullToggleButton.setText('Show less');
				} else {
					contentEl.addClass('is-medium-clamped');
					fullToggleButton.setText('Show full note');
				}
			};

			fullToggleButton.addEventListener('click', () => {
				isFullyExpanded = !isFullyExpanded;
				updateMediumClamp();
				if (!isFullyExpanded) {
					window.requestAnimationFrame(() => {
						if (!isFullyExpanded) scrollToCardTop();
					});
				}
			});

			//connect click event
			toggleButton.addEventListener('click', () => {
				void (async () => {
				isExpanded = !isExpanded;
				setIcon(toggleButton, isExpanded ? 'chevron-down' : 'chevron-right');
				toggleButton.setAttr('aria-label', isExpanded ? 'Collapse note' : 'Expand note');

				if (isExpanded) {
					contentEl.removeClass('is-compact-clamped');
					await renderContent(bodyText);
					if (contentEl.scrollHeight > this.medium_height) {
						isFullyExpanded = false;
						updateMediumClamp();
						fullToggleButton.removeClass('is-hidden');
					} else {
						contentEl.removeClass('is-medium-clamped');
						fullToggleButton.addClass('is-hidden');
					}					
				} else {
					await renderContent(previewExcerpt);
					contentEl.removeClass('is-medium-clamped');
					contentEl.addClass('is-compact-clamped');
					fullToggleButton.addClass('is-hidden');
					scrollToCardTop();
				}
				})();
			});
		} else {
			//short note fits completely inside 110px, no fade needed
			contentEl.removeClass('is-compact-clamped');
		}
		this.renderButtons(cardEl, entry);
		
	}

	private renderProperties(cardEl:HTMLElement, entry:BasesEntry): void {
		//get ordered list of property IDs the user enabled in the base toolbar
		const propertyIds = this.config.getOrder();

		if (propertyIds.length === 0) return;

		//horizontal container for property badges
		const propsRowEl = cardEl.createDiv({cls: 'forum-feed-props'});

		for (const propId of propertyIds) {
			//skip basename property, since we already display it as the title
			if (propId === 'file.basename') continue;
			if (propId === 'file.name') continue;
			//fetch value for this note
			const val = entry.getValue(propId);
			//skip empty/missing props on this note
			if (!val || !val.isTruthy()) continue;
			//get a clean, human-readable label for this property
			const label = this.config.getDisplayName(propId);
			//draw a small pill element
			propsRowEl.createSpan( {
				text: `${label}: ${val.toString()}`,
				cls: 'forum-feed-prop-badge'
			})
		}
	}
	private getActions():FeedActionConfig[] {
		const saved = this.config.get('actions');
		if (Array.isArray(saved)) {
			return saved as FeedActionConfig[];
		}

		//default test action
		return [
			{
				id: 'copy-link',
				name: 'Copy Link',
				icon: 'link',
				engine: 'js-inline',
				target: 'await navigator.clipboard.writeText(`[[${ctx.file.basename}]]`); new Notice("Copied link to clipboard", 2000);',
			}
		];
	}
	private getButtons():FeedButtonConfig[] {
		const saved = this.config.get('buttons');
		if (Array.isArray(saved)) {
			return saved as FeedButtonConfig[];
		}
		// default starter button to test with
		return [
			{
				id:'btn-1',
				actionId: 'copy-link',
				label:""
			}
		];
	}
	private renderButtons(cardEl:HTMLElement, entry:BasesEntry): void {
		const actions = this.getActions();
		const buttons = this.getButtons();
		if (buttons.length === 0) return;

		// create horizontal footer row at the bottom of the card
		const btnBarEl = cardEl.createDiv('forum-feed-btn-bar')

		for (const btnConfig of buttons) {
			//look up the action
			const action = actions.find(a => a.id === btnConfig.actionId);
			if (!action) continue;

			//use the button's label and icon if set, otherwise use the action's 
			const displayLabel = btnConfig.label ?? action.name;
			const displayIcon = btnConfig.icon ?? action.icon;

			const btnEl = btnBarEl.createEl('button', {
				cls: 'forum-feed-action-btn'
			});

			//if the button config specifies a lucide icon, draw it inside the button
			if (displayIcon) {
				const iconSpan = btnEl.createSpan('forum-feed-action-icon')
				setIcon(iconSpan, displayIcon);
			}

			// add the button's text label
			if (displayLabel) {
				btnEl.createSpan({text:displayLabel});
			}

			//wire up the click event, passing both the button config and this card's file
			btnEl.addEventListener('click', () => {
				// Merge action defaults with button-specific overrides
				const mergedAction: FeedActionConfig = {
					...action,
					params: {
						...action.params,
						...btnConfig.params
					}
				};
				void this.runAction(mergedAction, entry);
			});
		}
	}
	private async runAction(action:FeedActionConfig, entry:BasesEntry): Promise<void> {
		//new Notice(`Running ${action.name}`)
		await this.runner.execute(action, entry.file);
	}
}
export default class ForumFeedPlugin extends Plugin {
	async onload() {
		this.registerBasesView(VIEW_TYPE, {
			name: 'Forum Feed',
			icon: 'message-square',
			factory: (controller, containerEl) => {
				return new ForumFeedView(controller, containerEl);

			},
			options: () => [
				{
					type: 'toggle',
					key: 'showConfigButton',
					displayName: 'Show "Configure actions" button',
					default: false
				}
			]

		});

	}

}