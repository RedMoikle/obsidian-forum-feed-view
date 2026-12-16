import {App, TFile, Notice, moment} from 'obsidian'
export class ActionContext {
  public moment = moment;

  constructor(
    public app: App,
    public file: TFile,
    public params: Record<string,unknown>,
  ) {}
  notice(message:string) {
    new Notice(message);
  }
  getProp(key:string) {
    const cache = this.app.metadataCache.getFileCache(this.file);
    return cache?.frontmatter?.[key] as unknown;
  }
  async setProp(key:string, value:unknown): Promise<void> {
    await this.app.fileManager.processFrontMatter(this.file, (frontmatter:Record<string, unknown>) => {
      frontmatter[key] = value;
    });
  }
  //Set or update multiple frontmatter properties in a single file write
  async setProps(updates: Record<string, unknown>): Promise<void> {
      await this.app.fileManager.processFrontMatter(
          this.file,
          (frontmatter: Record<string, unknown>) => {
              Object.assign(frontmatter, updates);
          }
      );
  }
  async addTag(tag:string): Promise<void> {
    const cleanTag: string = tag.replace(/^#/, '').trim();
    if (!cleanTag) return;
    await this.app.fileManager.processFrontMatter(this.file, (frontmatter: Record<string, unknown>) => {
      const existing = frontmatter.tags;
      let tagsList: string[] = [];

      if (Array.isArray(existing)) {
        tagsList = existing.map(String);
      } else if (typeof existing === 'string') {
        tagsList = [existing];
      }

      // Operate on 'tagsList' (which is typed as string[]), NOT 'frontmatter.tags'
      if (!tagsList.includes(cleanTag)) {
        tagsList.push(cleanTag);
      }

      // Assign the clean array back at the end
      frontmatter.tags = tagsList;
    });
  }
  async removeTag(tag:string): Promise<void> {
    const cleanTag:string = tag.replace(/^#/, '').trim();
    if (!cleanTag) return;
    await this.app.fileManager.processFrontMatter(this.file, (frontmatter:Record<string, unknown>) => {
      const existing = frontmatter.tags;
      let tagsList: string[] = [];

      if (Array.isArray(existing)) {
        tagsList = existing.map(String);
      } else if (typeof existing === 'string') {
        tagsList = [existing];
      }
      const index = tagsList.indexOf(cleanTag);
      if (index !== -1) {
        tagsList.splice(index, 1);
      }

      frontmatter.tags = tagsList;
    });
  }
  async copyLink(): Promise<void> {
    const link = this.app.fileManager.generateMarkdownLink(this.file, '');
    await navigator.clipboard.writeText(link);
  }
  async createNote(
    path: string,
    frontmatter: Record<string, unknown> = {},
    body: string = ""
  ): Promise<TFile> {
    const fullPath = path.endsWith('.md') ? path: `${path}.md`;
    const newFile = await this.app.vault.create(fullPath, body);

    if (Object.keys(frontmatter).length > 0) {
      await this.app.fileManager.processFrontMatter(newFile, (fm) => {
        Object.assign(fm, frontmatter);
      });
    }
    return newFile;
  }
}