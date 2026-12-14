import { App, Notice, TFile } from "obsidian";
import { ActionContext } from "./ActionContext";
import { FeedActionConfig } from "./types";

// 1. Define our custom type alias for the AsyncFunction constructor
type AsyncScriptConstructor = new (...args: string[]) => (ctx: ActionContext) => Promise<void>;

// 2. Grab JavaScript's built-in AsyncFunction class and apply our type alias
const asyncProto = Object.getPrototypeOf(async function () {}) as {
    constructor: AsyncScriptConstructor;
};
const AsyncFunction = asyncProto.constructor;

export class ActionRunner {
    constructor(private app: App) {}

    async execute(action:FeedActionConfig, file:TFile):Promise<void> {
        //build the context for the action to receive
        const ctx = new ActionContext(this.app, file, action.params ?? {});
        try {
            switch (action.engine) {
                case 'js-inline':
                    await this.runJsCode(action.target, ctx);
                    break;
                case 'js-file':
                    await this.runJsFile(action.target, ctx);
                    break;
                default:
                    new Notice(`Engine "${action.engine}" is not implemented yet`);
            }
        } catch (err) {
            console.error(`Forum Feed Action Error [${action.name}]:`, err);
            const msg = err instanceof Error ? err.message : String(err);
            new Notice(`Action "${action.name}" failed: ${msg}`);
        }
    }
    private async runJsCode(code:string, ctx:ActionContext):Promise<void> {
        const userFn = new AsyncFunction('ctx', code);
        await userFn(ctx);
    }
    private async runJsFile(filePath:string, ctx:ActionContext): Promise<void> {
        //look up the js file in the user's vault
        const scriptFile = this.app.vault.getAbstractFileByPath(filePath);
        if (!(scriptFile instanceof TFile)) {
            throw new Error(`Script file not found: ${filePath}`);
        }
        const code = await this.app.vault.read(scriptFile);
        await this.runJsCode(code, ctx);
    }
}