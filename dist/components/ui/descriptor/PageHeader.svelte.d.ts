import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        title: string;
        subtitle?: string | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {
        actions: {};
    };
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type PageHeaderProps = typeof __propDef.props;
export type PageHeaderEvents = typeof __propDef.events;
export type PageHeaderSlots = typeof __propDef.slots;
export default class PageHeader extends SvelteComponent<PageHeaderProps, PageHeaderEvents, PageHeaderSlots> {
}
export {};
