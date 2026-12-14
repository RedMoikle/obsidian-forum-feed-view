import {
	Plugin, BasesView, QueryController, setIcon, BasesEntry, 
	getFrontMatterInfo, Keymap, MarkdownRenderer,
	Notice
} from 'obsidian';
import { FeedButtonConfig, FeedActionConfig} from './types';
import { ActionRunner } from './ActionRunner';

const VIEW_TYPE = 'forum-feed';

class ForumFeedView extends BasesView {
	readonly type = VIEW_TYPE;
	private containerEl: HTMLElement;
	private runner: ActionRunner
	constructor(controller:QueryController, parentEl:HTMLElement) {
		super(controller);
		this.containerEl = parentEl.createDiv({cls: 'forum-feed-container'});
		this.runner = new ActionRunner(this.app)
	}

	public onDataUpdated(): void {
		this.containerEl.empty();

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

		//helper function to scroll to the top of the card when the expanded card is contracted
		const scrollToCardTop = () => {
			//only scroll if the top of the card has been scrolled out of view
			const cardTop = cardEl.getBoundingClientRect().top;
			if (cardTop < 0) {
				cardEl.scrollIntoView({behavior: 'smooth', block: 'nearest'});
			}
		}

		//helper function to open the note when the title is clicked
		const openNote = (evt:MouseEvent) => {
			const newTab = Keymap.isModEvent(evt);
			void this.app.workspace.openLinkText(entry.file.path, '', newTab);
		};
		titleEl.addEventListener('click', openNote);
		titleEl.addEventListener('auxclick', (evt:MouseEvent) => {
			// open in new tab on middle click
			if (evt.button === 1) {
				evt.preventDefault();
				openNote(evt);
			}
		});

		//body text calculation
		const rawContent = await this.app.vault.cachedRead(entry.file);
		const {contentStart} = getFrontMatterInfo(rawContent);
		const bodyText = rawContent.slice(contentStart).trim();
		const lines = bodyText.split('\n');
		const isLong = lines.length > 3;
		const previewText = isLong ? lines.slice(0, 3).join('\n') + '...' : bodyText;

		

		//properties
		this.renderProperties(cardEl, entry);
		

		
		//create the text paragraph
		const contentEl = cardEl.createEl('p', {
			text: previewText || '(Empty note)',
			cls: 'forum-feed-body'
		});

		//add button if long enough
		if (isLong) {
			let isExpanded = false;
			let isFullyExpanded = false;

			const toggleButton = headerEl.createEl('button', {
				cls: 'forum-feed-toggle-button',
				attr: {'aria-label': 'Expand note'}
			});
			setIcon(toggleButton, 'chevron-down');

			//bottom button for very tall notes (hidden unless needed)#
			const fullToggleButton = cardEl.createEl('button', {
				text: 'Show full note',
				cls: 'forum-feed-full-button is-hidden',
			});

			//helper to apply/remove the 350px height clamp
			const updateHeightClamp = () => {
				if (isFullyExpanded) {
					contentEl.removeClass('is-clamped');
					fullToggleButton.setText('Show less');
				} else {
					contentEl.addClass('is-clamped');
					fullToggleButton.setText('Show full note');
					scrollToCardTop(); //this doesn't seem to work here
				}
			};
			fullToggleButton.addEventListener('click', () => {
				isFullyExpanded = !isFullyExpanded;
				updateHeightClamp();
			});
			//connect click event
			toggleButton.addEventListener('click', () => {
        void (async () => {
          isExpanded = !isExpanded;
          contentEl.setText(isExpanded ? bodyText : previewText);
          toggleButton.setAttr('aria-label', isExpanded ? 'Collapse note' : 'Expand note');
          setIcon(toggleButton, isExpanded ? 'chevron-up' : 'chevron-down');
    
          if (isExpanded) {
            //wipe the preview text and render the full markdown content
            contentEl.empty();
            contentEl.addClass('is-rendered-markdown');
            await MarkdownRenderer.render(
              this.app,
              bodyText,
              contentEl,
              entry.file.path,
              this
            )
            //check if the rendered content is taller than 350px
            if (contentEl.scrollHeight > 350) {
              isFullyExpanded = false;
              updateHeightClamp();
              fullToggleButton.removeClass('is-hidden');
            } else {
              fullToggleButton.addClass('is-hidden');
              fullToggleButton.addClass('is-hidden');	
            }
          } else {
            //restore the preview text and remove the rendered markdown
            contentEl.removeClass('is-rendered-markdown', 'is-clamped');
            contentEl.setText(previewText);
            fullToggleButton.addClass('is-hidden');
            scrollToCardTop();
          }
        })();
			});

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
        void (async() => {
          await this.runAction(action, entry);
        })();
				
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

			}

		});

	}

}