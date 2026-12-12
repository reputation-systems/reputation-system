import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        title: string;
        description?: string | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {
        icon: {};
        actions: {};
    };
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type EmptyStateProps = typeof __propDef.props;
export type EmptyStateEvents = typeof __propDef.events;
export type EmptyStateSlots = typeof __propDef.slots;
export default class EmptyState extends SvelteComponent<EmptyStateProps, EmptyStateEvents, EmptyStateSlots> {
}
export {};
