import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        items: {
            id: string;
            label: string;
            sub?: string;
            count?: number;
        }[];
        value: string;
        label: string;
    };
    events: {
        change: CustomEvent<string>;
    } & {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type SegmentedTabsProps = typeof __propDef.props;
export type SegmentedTabsEvents = typeof __propDef.events;
export type SegmentedTabsSlots = typeof __propDef.slots;
export default class SegmentedTabs extends SvelteComponent<SegmentedTabsProps, SegmentedTabsEvents, SegmentedTabsSlots> {
}
export {};
