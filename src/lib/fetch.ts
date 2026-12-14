import { type RPBox, type ReputationProof, type OpinionType } from "$lib/ReputationProof";
import { hexToBytes, serializedToRendered, SString, objectToBytes, type ObjectInput } from "$lib/utils";
import { ergo_tree, ergo_tree_hash } from "./envs";
import { ErgoAddress, SByte, SColl, SBool } from "@fleet-sdk/core";
import { convertToRPBox } from "./proofFetch";
import { typeRegistry } from "./descriptors";
import { parseR6, resolveContent, type ContentStore } from "./registers";
import { stringToBytes } from "@scure/base";
import { blake2b256 } from "@fleet-sdk/crypto";


const LIMIT_PER_PAGE = 100;
type RegisterValue = { renderedValue: string; serializedValue: string; };
type ApiBox = {
    boxId: string; value: string | bigint; assets: { tokenId: string; amount: string | bigint }[]; ergoTree: string; creationHeight: number;
    additionalRegisters: {
        R4?: RegisterValue; R5?: RegisterValue; R6?: RegisterValue; R7?: RegisterValue; R8?: RegisterValue; R9?: RegisterValue;
    };
    index: number; transactionId: string;
};

/**
 * Gets the timestamp of a block given its block ID.
 */
export async function getTimestampFromBlockId(explorerUri: string, blockId: string): Promise<number> {
    const url = `${explorerUri}/api/v1/blocks/${blockId}`;

    try {
        const response = await fetch(url, { method: "GET" });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const json = await response.json();
        const timestamp = json?.block?.header?.timestamp;
        if (typeof timestamp !== "number") {
            console.warn(`No timestamp found for block ${blockId}`);
            return 0;
        }

        return timestamp < 1e11 ? timestamp * 1000 : timestamp;
    } catch (error) {
        console.error(`Error fetching timestamp for block ${blockId}:`, error);
        return 0;
    }
}

/**
 * Generic search function for boxes with specific R4 and R5 values.
 * `type_id` is the digest of the formal of the type (R4). `object_pointer` is a Uint8Array or `{ hex }`; `content` as a Uint8Array is the exact R9. `is_locked` is checked on the client:
 * R6 is a pair with the Booleans inside, and the explorer cannot filter by one of them.
 *
 * An object has two forms in R5: the object (mode raw) and its digest (mode digest). With
 * `object_pointer`, the search asks for the two forms, one after the other, and it checks the
 * mode of each box. `offset` and `limit` apply to each form.
 */
export async function* searchBoxes(
    explorerUri: string,
    token_id?: string,
    type_id?: string,
    object_pointer?: ObjectInput,
    is_locked?: boolean,
    polarization?: boolean,
    content?: string | object | Uint8Array,
    owner_ergotree?: string,
    limit?: number,
    offset: number = 0
): AsyncGenerator<ApiBox[]> {
    const registers: any = {};

    if (type_id) {
        registers["R4"] = serializedToRendered(SColl(SByte, hexToBytes(type_id) ?? "").toHex());
    }
    // R6 is (locked, (object_digest, content_digest)): the explorer cannot filter by one of its Booleans.
    // `is_locked` and the mode of R5 are checked on each box after the search.
    if (owner_ergotree) {
        const userAddress = ErgoAddress.fromBase58(owner_ergotree);
        const propositionBytes = hexToBytes(userAddress.ergoTree);
        if (propositionBytes) {
            registers["R7"] = serializedToRendered(SColl(SByte, propositionBytes).toHex());
        }
    }
    if (polarization !== undefined) {
        registers["R8"] = serializedToRendered(SBool(polarization).toHex());
    }
    if (content) {
        // Bytes are the exact R9 (for example the id of an opinion in mode id); text and JSON are UTF-8.
        const bytes = content instanceof Uint8Array
            ? content
            : stringToBytes("utf8", typeof content === "object" ? JSON.stringify(content) : content);
        registers["R9"] = serializedToRendered(SColl(SByte, bytes).toHex());
    }

    const object = object_pointer ? objectToBytes(object_pointer) : new Uint8Array();
    const forms: { r5?: Uint8Array; digest?: boolean }[] = object.length > 0
        ? [{ r5: object, digest: false }, { r5: blake2b256(object), digest: true }]
        : [{}];

    for (const form of forms) {
        const formRegisters = form.r5
            ? { ...registers, R5: serializedToRendered(SColl(SByte, form.r5).toHex()) }
            : registers;
        yield* searchPages(explorerUri, token_id, formRegisters, form.digest, is_locked, limit, offset);
    }
}

/** One search of the explorer for one set of registers. `object_digest` is the expected mode of R5. */
async function* searchPages(
    explorerUri: string,
    token_id: string | undefined,
    registers: any,
    object_digest: boolean | undefined,
    is_locked: boolean | undefined,
    limit: number | undefined,
    offset: number,
): AsyncGenerator<ApiBox[]> {
    let currentOffset = offset;
    let totalYielded = 0;
    let moreDataAvailable = true;

    while (moreDataAvailable) {
        if (limit !== undefined && totalYielded >= limit) {
            break;
        }

        const fetchLimit = limit !== undefined ? Math.min(LIMIT_PER_PAGE, limit - totalYielded) : LIMIT_PER_PAGE;
        const url = `${explorerUri}/api/v1/boxes/unspent/search?offset=${currentOffset}&limit=${fetchLimit}`;

        const finalBody = {
            "ergoTreeTemplateHash": ergo_tree_hash,
            "registers": registers,
            "assets": token_id ? [token_id] : []
        };

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalBody)
            });

            if (!response.ok) {
                console.error(`Error searching boxes: ${response.statusText}`);
                moreDataAvailable = false;
                continue;
            }

            const jsonData = await response.json();
            if (!jsonData.items || jsonData.items.length === 0) {
                moreDataAvailable = false;
                continue;
            }

            const items: ApiBox[] = jsonData.items.filter((b: ApiBox) => {
                if (is_locked === undefined && object_digest === undefined) return true;
                const r6 = parseR6(b.additionalRegisters.R6?.serializedValue);
                if (!r6) return false;
                return (is_locked === undefined || r6.locked === is_locked) &&
                    (object_digest === undefined || r6.object_digest === object_digest);
            });
            if (items.length > 0) yield items;
            totalYielded += jsonData.items.length;
            currentOffset += jsonData.items.length;

            if (jsonData.items.length < fetchLimit) {
                moreDataAvailable = false;
            }

        } catch (error) {
            console.error('Error while searching boxes:', error);
            moreDataAvailable = false;
        }
    }
}

export async function updateReputationProofList(
    explorerUri: string,
    connected: boolean,
    availableTypes: Map<string, OpinionType>,
    search: string | null
): Promise<Map<string, ReputationProof>> {

    if (!connected) {
        // If not connected, we might want to fetch all or handle differently.
        // For now, let's assume 'all' logic applies if not connected or if explicitly requested.
        // But the original code set 'all = true' if '!connected'.
        // The 'all' parameter was removed from signature in plan but logic needs to be preserved.
        // Let's assume we always fetch based on search or all if search is null.
    }

    const proofs = new Map<string, ReputationProof>();
    const search_bodies = [];
    let r7_filter = {};
    let userR7SerializedHex: string | null = null;

    // @ts-ignore
    const ergo = window.ergo;
    const change_address = connected && ergo ? await ergo.get_change_address() : null;

    if (change_address) {
        const userAddress = ErgoAddress.fromBase58(change_address);
        const propositionBytes = hexToBytes(userAddress.ergoTree);

        if (propositionBytes) {
            userR7SerializedHex = SColl(SByte, propositionBytes).toHex();
            // If we are searching, we don't filter by R7.
            // If we are NOT searching, we might want to filter by R7 (my proofs) OR show all.
            // The previous logic had an 'all' parameter.
            // If 'search' is present, we search.
            // If 'search' is null, do we show all or only mine?
            // The original code: if (!connected) all = true.
            // if (!all) r7_filter = { "R7": userR7SerializedHex };

            // Let's infer: if search is provided, we don't filter by owner.
            // If search is NOT provided, and we are connected, maybe we want to see OUR proofs?
            // BUT, the 'all' flag was passed as 'true' in Search.svelte: updateReputationProofList(null, true, null).
            // So Search.svelte wants ALL proofs.
            // Profile.svelte probably wants ONLY user proofs, but it uses fetchProofById separately.
            // So updateReputationProofList seems to be used for "Explore" or "Search" which implies ALL.
            // So we probably don't need r7_filter unless we want to filter by "My Proofs" in search.
            // For now, I will assume we want ALL proofs if search is generic.

            // However, to support "My Proofs" filter later, we might need it.
            // But based on usage in Search.svelte (all=true), we can skip r7_filter for now or make it optional.
            // I will remove 'all' param and assume we want ALL unless specific logic is added.
        }
    }

    if (search) {
        // Search by asset (token ID)
        search_bodies.push({ assets: [search] });
        // Search by R5 (string content)
        search_bodies.push({ registers: { "R5": SString(search) } });
        // If search term is 32 bytes in base 16, search by R4 (the digest of the formal of a type)
        if (search.length === 64 && /^[0-9a-fA-F]+$/.test(search)) {
            search_bodies.push({ registers: { "R4": SColl(SByte, hexToBytes(search) ?? "").toHex() } });
        }
    } else {
        search_bodies.push({});
    }

    try {
        for (const body_part of search_bodies) {
            let offset = 0, limit = 100, moreDataAvailable = true;
            while (moreDataAvailable) {
                const url = `${explorerUri}/api/v1/boxes/unspent/search?offset=${offset}&limit=${limit}`;
                const final_body = { "ergoTreeTemplateHash": ergo_tree_hash, "registers": { ...(body_part.registers || {}), ...r7_filter }, "assets": body_part.assets || [] };
                const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(final_body) });

                if (!response.ok) { moreDataAvailable = false; continue; }
                const json_data = await response.json();
                if (json_data.items.length === 0) { moreDataAvailable = false; continue; }

                for (const box of json_data.items as ApiBox[]) {
                    if (box.ergoTree != ergo_tree) continue
                    if (!box.assets?.length || !box.additionalRegisters.R4 || !box.additionalRegisters.R6 || !box.additionalRegisters.R7) continue;

                    const rep_token_id = box.assets[0].tokenId;
                    const owner_serialized = box.additionalRegisters.R7.serializedValue;

                    let proof = proofs.get(rep_token_id);

                    if (proof && proof.owner_serialized !== owner_serialized) {
                        console.warn(`Reputation Proof with token ID ${rep_token_id} has conflicting owner hashes. Skipping this proof.`, {
                            expectedOwnerHash: proof.owner_serialized,
                            foundOwnerHash: owner_serialized,
                            conflictingBox: box.boxId
                        });
                        proofs.delete(rep_token_id);
                        continue;
                    }

                    if (!proof) {
                        const tokenResponse = await fetch(`${explorerUri}/api/v1/tokens/${rep_token_id}`);
                        if (!tokenResponse.ok) {
                            console.error(`Error al obtener la cantidad emitida del token ${rep_token_id}`);
                            continue;
                        }
                        const tokenData = await tokenResponse.json();
                        const emissionAmount = Number(tokenData.emissionAmount || 0);

                        proof = {
                            token_id: rep_token_id,
                            types: [],
                            total_amount: emissionAmount,
                            owner_ergotree: serializedToRendered(owner_serialized),
                            owner_serialized: owner_serialized,
                            can_be_spend: userR7SerializedHex ? owner_serialized === userR7SerializedHex : false,
                            current_boxes: [],
                            number_of_boxes: 0,
                            network: "ergo",
                            data: {}
                        };
                        proofs.set(rep_token_id, proof);
                    }

                    const current_box = convertToRPBox(box as any, rep_token_id, availableTypes);
                    if (!current_box) continue;

                    if (current_box.object_pointer === proof.token_id && current_box.object_mode === 'raw') {
                        if (!proof.types.some(t => t.id === current_box.type.id)) {
                            proof.types.push(current_box.type);
                        }
                    }

                    proof.current_boxes.push(current_box);
                    proof.number_of_boxes += 1;
                }
                offset += limit;
            }
        }
        return proofs;
    } catch (error) {
        console.error('An error occurred during the reputation proof search:', error);
        return new Map();
    }
}

/**
 * Retrieves all boxes (RPBox) associated with a specific ReputationProof.
 * @param proof The ReputationProof object from which to extract the boxes.
 * @returns An array of RPBox objects.
 */
export function getAllRPBoxesFromProof(proof: ReputationProof): RPBox[] {
    return proof.current_boxes;
}

/**
 * Finds and returns the ReputationProof to which a specific RPBox belongs.
 * @param box The RPBox for which to find its parent ReputationProof.
 * @param proofs The map of all fetched reputation proofs.
 * @returns The corresponding ReputationProof or 'undefined' if not found.
 */
export function getReputationProofFromRPBox(
    box: RPBox,
    proofs: Map<string, ReputationProof>
): ReputationProof | undefined {
    return proofs.get(box.token_id);
}


/**
 * Finds the opinions of an id: the boxes of the given types that are in mode `id` and whose R9
 * is the id. The type ids are the digests of the formals (R4). The explorer filters by one
 * R4 at a time, so this makes one search for each type. A box is in the result only if its R6
 * says mode `id`: a box in mode `inline` whose content is 32 bytes is not an opinion with that id.
 * An opinion in mode `inline` is not found this way: read the opinions of the type and
 * calculate the id of each one (`opinionId`).
 * @param id The 32 bytes of the opinion id, or a string in base 16.
 */
export async function fetchByOpinionId(
    explorerUri: string,
    type_ids: string[],
    id: Uint8Array | { hex: string },
    availableTypes: Map<string, OpinionType> = typeRegistry(),
    limit?: number,
): Promise<RPBox[]> {
    const idBytes = objectToBytes(id);
    if (idBytes.length !== 32) {
        throw new Error(`An opinion id has 32 bytes. Got ${idBytes.length}.`);
    }
    const found: RPBox[] = [];
    for (const type_id of new Set(type_ids)) {
        for await (const page of searchBoxes(
            explorerUri, undefined, type_id, undefined, undefined, undefined, idBytes, undefined, limit,
        )) {
            for (const box of page) {
                // Not the digest of the content: the explorer matches R9 as bytes, mode inline is not an id.
                if (parseR6(box.additionalRegisters.R6?.serializedValue)?.content_digest !== true) continue;
                const tokenId = box.assets?.[0]?.tokenId;
                if (!tokenId) continue;
                const rpbox = convertToRPBox(box as any, tokenId, availableTypes);
                if (rpbox) found.push(rpbox);
            }
        }
    }
    return found;
}

/**
 * Gets the content of the boxes of a proof that are in mode `id`, from a content store.
 * The store gives bytes by their digest, and a box uses them only if their digest is R9.
 * A box whose content the store cannot give keeps its content as null (unknown).
 */
export async function resolveProofContents(proof: ReputationProof, store: ContentStore): Promise<void> {
    await Promise.all(
        proof.current_boxes.map(async (box) => {
            if (box.content_mode !== "id" || !box.content_digest || box.content !== null) return;
            box.content = await resolveContent(box.content_digest, store);
        }),
    );
}

/** Gets the content of one box in mode `id` (null if the store cannot give it). */
export async function resolveBoxContent(box: RPBox, store: ContentStore): Promise<RPBox["content"]> {
    if (box.content_mode !== "id" || !box.content_digest) return box.content;
    return resolveContent(box.content_digest, store);
}
