
export type ActionEngine = 
    | 'js-inline' // raw js snippet stored directly in the .bases file
    | 'js-file' // path to a js file stored in the vault, relative to the .bases file
    | 'command' // any built in or community Obsidian command id
    | 'templater' // path to templater template file
    | 'quickadd'; //name of a quickadd choice/macro

export interface FeedActionConfig {
    id:string; //unique action id
    name:string; //human readable name
    icon?:string; //default lucide icon
    engine:ActionEngine; //which engine runs this action?
    target:string // code snippet, file path, command ID or choice name
    params?: Record<string, unknown> //Flexible arguments passed to the action
}

// Blueprint for a single custom button configured in the .bases file
export interface FeedButtonConfig {
    id:string; //unique id
    actionId:string; // points to a FeedActionConfig.id
    label?:string; //optional label override from the action
    icon?:string; //optional lucide icon override
    params?:Record <string, unknown> //overrides or adds to action.params
}
