import {App, TFile, Notice, moment} from 'obsidian'
export class ActionContext {
  public moment = moment;

  constructor(
    public app: App,
    public file: TFile,
    public params: Record<string,any>,
  ) {}
  notice(message:string) {
    new Notice(message);
  }
  getProp(key:string) {
    const cache = this.app.metadataCache.getFileCache(this.file);
    return cache?.frontmatter?.[key];
  }
  async setProp(key:string, value:any): Promise<void> {
    await this.app.fileManager.processFrontMatter(this.file, (frontmatter:Record<string, any>) => {
      frontmatter[key] = value;
    });
  }
  async addTag(tag:string): Promise<void> {
    const cleanTag: string = tag.replace(/^#/, '').trim();
    if (!cleanTag) return;
    await this.app.fileManager.processFrontMatter(this.file, (frontmatter:Record<string, any>) => {
      if (!frontmatter.tags) {
        frontmatter.tags = [];
      } else if (typeof(frontmatter.tags) === 'string') {
        frontmatter.tags = [frontmatter.tags];
        
      }
      if (!frontmatter.tags.includes(cleanTag)) {
        frontmatter.tags.push(cleanTag);
      }
      
    });
  } 
  async copyLink(): Promise<void> {
    const link = this.app.fileManager.generateMarkdownLink(this.file, '');
    await navigator.clipboard.writeText(link);
  }
  async createNote(
    path: string,
    frontmatter: Record<string, any> = {},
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