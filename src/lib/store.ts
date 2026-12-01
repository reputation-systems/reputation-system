import { writable } from 'svelte/store';
// Node-safe browser detection. Previously `import { browser } from '$app/environment'`,
// but that SvelteKit virtual module does not resolve under plain Node, which
// broke the `reputation-system/node` entry point (the store is in its graph via
// utils/ReputationProof). `typeof window` is equivalent for the localStorage guard.
const browser = typeof window !== 'undefined';
import type { ReputationProof, OpinionType } from './ReputationProof';
import { explorer_uri as defaultExplorerUri } from './envs';
import { typeRegistry, parseDescriptor, opinionTypeFromDescriptor, serializeDescriptor } from './descriptors';

function createPersistedStringStore(key: string, initialValue: string) {
    const store = writable(initialValue);

    if (browser) {
        const storedValue = window.localStorage.getItem(key);
        if (storedValue) {
            store.set(storedValue);
        }

        store.subscribe((value) => {
            window.localStorage.setItem(key, value);
        });
    }

    return store;
}

// Main store for holding fetched reputation proofs, keyed by token ID.
export const proofs = writable<Map<string, ReputationProof>>(new Map());
export const reputation_proof = writable<ReputationProof | null>(null);
export const user_profiles = writable<ReputationProof[]>([]);

// UI state stores
export const advance_mode = writable<boolean>(false);
export const fetch_all = writable<boolean>(true);
export const building_graph = writable<boolean | null>(null);

// Wallet and connection state stores
export const address = writable<string | null>(null);
export const network = writable<string | null>(null);
export const connected = writable<boolean>(false);
export const explorer_uri = createPersistedStringStore(
    'explorer_uri',
    defaultExplorerUri,
);

// App logic stores
export const compute_deep_level = writable<number>(5);
export const searchStore = writable<string | null>(null);
export const data_store = writable<any | null>(null);

// --- Known opinion types ---
// A type has no deployment: its id is the digest of its formal. The registry holds the formals that
// this application knows: the built-in ones, and the ones that the user adds (kept in this browser).
const CUSTOM_TYPES_KEY = 'custom_types';

function loadCustomTypes(): OpinionType[] {
    if (!browser) return [];
    try {
        const stored: string[] = JSON.parse(window.localStorage.getItem(CUSTOM_TYPES_KEY) ?? '[]');
        return stored.map((text) => opinionTypeFromDescriptor(parseDescriptor(text)));
    } catch (e) {
        console.warn('Could not read the custom types, ignoring them.', e);
        return [];
    }
}

export const types = writable<Map<string, OpinionType>>(typeRegistry(loadCustomTypes()));

/**
 * Adds an opinion type from the text of a descriptor file (tags, prose and formal).
 * Returns the type. Its id is the digest of the formal.
 */
export function registerType(descriptorText: string, isRepProof = false): OpinionType {
    const type = opinionTypeFromDescriptor(parseDescriptor(descriptorText), isRepProof);
    types.update((map) => new Map(map).set(type.id, type));
    if (browser) {
        try {
            const stored: string[] = JSON.parse(window.localStorage.getItem(CUSTOM_TYPES_KEY) ?? '[]');
            stored.push(serializeDescriptor(type));
            window.localStorage.setItem(CUSTOM_TYPES_KEY, JSON.stringify(stored));
        } catch (e) {
            console.warn('Could not keep the custom type.', e);
        }
    }
    return type;
}
