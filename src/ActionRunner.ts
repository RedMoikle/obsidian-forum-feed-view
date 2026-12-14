import { App, Notice, TFile } from "obsidian";
import { ActionContext } from "./ActionContext";
import { FeedActionConfig } from "./types";

// Define our custom type alias for the AsyncFunction constructor
type AsyncScriptConstructor = new (...args: string[]) => (ctx: ActionContext) => Promise<void>;

// Grab JavaScript's built-in AsyncFunction class and apply our type alias
const asyncProto = Object.getPrototypeOf(async function () {}) as {
    constructor: AsyncScriptConstructor;
};
const AsyncFunction = asyncProto.constructor;

interface AppWithCommands extends App {
    commands?: {
        findCommand(id:string):unknown;
        executeCommandById(id:string): void;
    };
}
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
                case 'command':
                    await this.runObsidianCommand(action.target, file);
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
    private async runWithActiveFile(
        file:TFile,
        task: () => Promise<void> | void
    ): Promise<void> {
        const previousLeaf = this.app.workspace.getMostRecentLeaf();
        const tempLeaf = this.app.workspace.getLeaf('tab');
        try {
            await tempLeaf.openFile(file, {active:true});
            // wait 100ms so obsidian registers the newly focused note
            await new Promise((resolve) => window.setTimeout(resolve, 100));
            await task();
        } finally {
            //always close the temp tab and restore previous view
            tempLeaf.detach();
            if (previousLeaf) {
                this.app.workspace.setActiveLeaf(previousLeaf, {focus:true});
            }
        }
    }
    private async runObsidianCommand(commandId:string, file:TFile): Promise<void> {
        const commands = (this.app as AppWithCommands).commands;
        if (!commands?.findCommand(commandId)) {
            throw new Error(`Obsidian command not found: "${commandId}"`);
        }
        await this.runWithActiveFile(file, () => {
            commands.executeCommandById(commandId);
        });
    }
}