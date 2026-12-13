import {
	Plugin, BasesView, QueryController, setIcon, BasesEntry, 
	getFrontMatterInfo, Keymap, MarkdownRenderer
} from 'obsidian';

const VIEW_TYPE = 'forum-feed';

class ForumFeedView extends BasesView {
	readonly type = VIEW_TYPE;
	private containerEl: HTMLElement;
	constructor(controller:QueryController, parentEl:HTMLElement) {
		super(controller);
		this.containerEl = parentEl.createDiv({cls: 'forum-feed-container'});
	}

	public onDataUpdated(): void {
		this.containerEl.empty();

		for (const group of this.data.groupedData) {
			for (const entry of group.entries) {
				this.renderCard(entry);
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

		//helper function to open the note when the title is clicked
		const openNote = (evt:MouseEvent) => {
			const newTab = Keymap.isModEvent(evt);
			this.app.workspace.openLinkText(entry.file.path, '', newTab);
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

		//add button if long enough
		if (isLong) {
			let isExpanded = false;
			const toggleButton = headerEl.createEl('button', {
				cls: 'forum-feed-toggle-button',
				attr: {'aria-label': 'Expand note'}
			});
			setIcon(toggleButton, 'chevron-down');

			//connect click event
			toggleButton.addEventListener('click', () => {
				isExpanded = !isExpanded;
				contentEl.setText(isExpanded ? bodyText : previewText);
				toggleButton.setAttr('aria-label', isExpanded ? 'Collapse note' : 'Expand note');
				setIcon(toggleButton, isExpanded ? 'chevron-up' : 'chevron-down');
			});
		}

		//properties
		this.renderProperties(cardEl, entry);
		

		
		//create the text paragraph
		const contentEl = cardEl.createEl('p', {
			text: previewText || '(Empty note)',
			cls: 'forum-feed-body'
		});

		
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
			propsRowEl.createEl('span', {
				text: `${label}: ${val.toString()}`,
				cls: 'forum-feed-prop-badge'
			})
		}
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