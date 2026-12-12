import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        width?: "default" | "narrow" | "wide" | undefined;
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
export type PageShellProps = typeof __propDef.props;
export type PageShellEvents = typeof __propDef.events;
export type PageShellSlots = typeof __propDef.slots;
export default class PageShell extends SvelteComponent<PageShellProps, PageShellEvents, PageShellSlots> {
}
export {};
