import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        tone?: "info" | "success" | "danger" | "warning" | undefined;
        title?: string | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {
        default: {};
    };
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type CalloutProps = typeof __propDef.props;
export type CalloutEvents = typeof __propDef.events;
export type CalloutSlots = typeof __propDef.slots;
export default class Callout extends SvelteComponent<CalloutProps, CalloutEvents, CalloutSlots> {
}
export {};
