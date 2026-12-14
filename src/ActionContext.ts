import {App, TFile, Notice} from 'obsidian'
export class ActionContext {
  public moment = moment;

  constructor(
    public app: App;
    public file: TFile;
    public params: Record<string,any>;
  ) {}
  notice(message:string) {
    new Notice(message);
  }
  getProp(key:string) {
    const cache = this.app.metadataCache.getFileCache(this.file);
    return cache?.frontmatter?.[key];
  }
  async setProp(key:string, value:any) Promise<void> {
    await this.app.fileManager.processFrontmatter(this.file, (frontmatter) => {
      frontmatter[key] = value;
    });
  }
  async addTag(tag:string) Promise<void> {
    const cleanTag: string = tag.replace(/^#/, '').trim();
    if (!cleantag) return;
    await this.app.fileManager.processFrontmatter(this.file, (frontmatter) => {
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
  async copyNote() Promise<void> {
    
  }
  async createNote() Promise<void> {
    
  }
}