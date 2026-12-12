import { SvelteComponent } from "svelte";
import type { OpinionType } from "../../../ReputationProof.js";
declare const __propDef: {
    props: {
        type?: OpinionType | null | undefined;
        digest?: string | undefined;
        showClass?: boolean | undefined;
        showDigest?: boolean | undefined;
        compact?: boolean | undefined;
        href?: string | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type TypeChipProps = typeof __propDef.props;
export type TypeChipEvents = typeof __propDef.events;
export type TypeChipSlots = typeof __propDef.slots;
export default class TypeChip extends SvelteComponent<TypeChipProps, TypeChipEvents, TypeChipSlots> {
}
export {};
