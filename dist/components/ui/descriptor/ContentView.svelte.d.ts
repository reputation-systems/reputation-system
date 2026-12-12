import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        content?: unknown;
        mode?: "inline" | "id" | undefined;
        digest?: string | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type ContentViewProps = typeof __propDef.props;
export type ContentViewEvents = typeof __propDef.events;
export type ContentViewSlots = typeof __propDef.slots;
export default class ContentView extends SvelteComponent<ContentViewProps, ContentViewEvents, ContentViewSlots> {
}
export {};
