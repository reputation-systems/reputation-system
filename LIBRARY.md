# Ergo Reputation System Library

This library provides the core logic and functions for interacting with the Ergo Reputation System. It handles proof creation, opinion management, asset sacrifice, and data fetching from the blockchain.

## Core Types

### `ReputationProof`
Represents a complete reputation proof, identified by a unique token ID.
```typescript
interface ReputationProof {
    token_id: string;
    types: OpinionType[];  // Types of the reserve box of the proof (R4 = digest of the formal)
    total_amount: number;  // Total reputation tokens minted
    owner_ergotree: string;
    owner_serialized: string;
    can_be_spend: boolean;
    current_boxes: RPBox[];
    number_of_boxes: number;
    network: string;
    data: object;
}
```

### `RPBox`
Represents a single box (UTXO) belonging to a reputation proof.
```typescript
interface RPBox {
    box: Box<Amount>;      // The raw Fleet SDK box
    box_id: string;
    type: OpinionType;
    token_id: string;
    token_amount: number;
    object_pointer: string; // R5, in base 16: the id of the proof itself (reserve box), the object of the opinion, or the digest of the object
    object_mode: 'raw' | 'digest'; // R6: R5 is the object, or its digest
    is_locked: boolean;     // R6, first Boolean: true if the box is locked
    polarization: boolean;  // R8: true for positive, false for negative
    content_mode: 'inline' | 'id'; // R6: R9 is the content, or its digest
    content_digest: string | null; // R9 in mode id (base 16)
    content: object | string | null; // R9 in mode inline. Null in mode id until `resolveBoxContent` gets it
}
```

### `OpinionType`
An opinion type. Its `id` is the digest of its formal: it is the `R4` of the boxes of the type. The tags and the prose give context and are not a part of the id.
```typescript
interface OpinionType {
    id: string;          // 32 bytes in base 16: the digest of the formal (R4)
    name: string;        // line `name=` of the formal
    description: string; // line `about=` of the formal
    tags: string[];
    prose: string;
    formal: string;
    isRepProof: boolean; // the line object of the formal is REPUTATION_PROOF_ID_CONCEPT_ID: the object is the id of another proof
}
```

### `ContentStore`
A source of content by digest, for the boxes in mode `id`. The application gives it.
```typescript
interface ContentStore {
    publish(content: Uint8Array, digest: string): Promise<void>; // digest: blake2b-256, base 16
    resolve(digest: string): Promise<Uint8Array | null>;
}
interface ContentOptions {
    object_mode?: 'raw' | 'digest' | 'auto'; // default 'auto': mode digest if the object is over MAX_RAW_OBJECT_BYTES
    content_mode?: 'inline' | 'id' | 'auto'; // default 'auto': mode id if the content is over MAX_INLINE_CONTENT_BYTES
    content_store?: ContentStore;
}
```

### `OutputConfig`
Configuration for creating or updating boxes via `update_boxes`. `ObjectInput` is `Uint8Array | { hex: string }`.
```typescript
interface OutputConfig {
    token_amount: number;
    type_id?: string;
    object_pointer?: ObjectInput;  // Uint8Array or { hex }. Default: the object of the first input box
    polarization?: boolean;
    content?: object | string | null;
    content_mode?: 'inline' | 'id' | 'auto';
    is_locked?: boolean;
    extra_erg?: bigint;
    receive_non_reputation_tokens?: boolean;
}
```

---

## Functions

### Proof & Opinion Management

#### `create_proof`
Creates a new reputation proof by minting a new proof token. The reserve box has the type `proof-description` (R4) by default.
```typescript
async function create_proof(
    explorerUri: string,
    total_supply: number,
    type_id: string = PROOF_DESCRIPTION_TYPE_ID,   // R4 of the reserve box
    content: object | string | null = null,
    sacrified_erg: bigint = 0n,
    sacrified_tokens: { tokenId: string; amount: bigint }[] = [],
    signer: Signer = new NautilusSigner(),
    options: ContentOptions = {}
): Promise<string | null>
```

#### `create_opinion`
Creates a new opinion box by spending tokens from a main box.
```typescript
async function create_opinion(
    explorerUri: string,
    token_amount: number,
    type_id: string,
    object_pointer: ObjectInput | undefined,   // Uint8Array or { hex: string }; no guess between hex and UTF-8
    polarization: boolean,
    content: object | string | null,
    is_locked: boolean = false,
    main_box: RPBox,
    signer: Signer = new NautilusSigner(),
    options: ContentOptions = {}
): Promise<string | null>
```

#### `update_opinion`
Updates an existing opinion box by recreating it with modified parameters.
```typescript
async function update_opinion(
    explorerUri: string,
    opinion_box: RPBox,
    polarization?: boolean,
    content?: object | string | null,
    token_amount_delta: number = 0,
    extra_erg: bigint = 0n,
    is_locked?: boolean,
    main_box?: RPBox,
    options: ContentOptions = {}
): Promise<string | null>
```

#### `remove_opinion`
Removes an opinion box by merging its assets into the main box.
```typescript
async function remove_opinion(
    explorerUri: string,
    opinion_box: RPBox,
    main_box: RPBox
): Promise<string | null>
```

#### `sacrifice_assets`
Adds ERG and tokens to an existing reputation box permanently.
```typescript
async function sacrifice_assets(
    explorerUri: string,
    target_box: RPBox,
    sacrified_erg: bigint = 0n,
    sacrified_tokens: { tokenId: string; amount: bigint }[] = []
): Promise<string | null>
```

#### `update_boxes`
Generic function for complex box manipulations (merge, split, redistribute).
```typescript
async function update_boxes(
    explorerUri: string,
    input_boxes: RPBox[],
    output_configs: OutputConfig[],
    sacrified_erg: bigint = 0n,
    sacrified_tokens: { tokenId: string; amount: bigint }[] = []
): Promise<string>
```

### Data Fetching

#### `fetchAllUserProofs`
Fetches all reputation proofs for the connected user.
```typescript
async function fetchAllUserProofs(
    explorerUri: string,
    is_self_defined: boolean | null = null,
    types: string[] = [],
    availableTypes: Map<string, OpinionType>
): Promise<ReputationProof[]>
```

#### `fetchProofById`
Fetches a complete `ReputationProof` by its token ID.

This function retrieves all unspent boxes associated with the specified reputation token, reconstructs the full proof, and returns it as a `ReputationProof` object.

```typescript
async function fetchProofById(
    explorerUri: string,
    tokenId: string
): Promise<ReputationProof | null>
```

**Parameters:**
- `explorerUri`: Base URL of the Ergo Explorer API.
- `tokenId`: The proof token ID.

**Returns:**
- A fully reconstructed `ReputationProof` object if the proof exists.
- `null` if no proof is found or an error occurs.

**Example:**
```typescript
const proof = await fetchProofById(
    explorer_uri,
    "9f8b6e2a4d7c..."
);

if (proof) {
    console.log("Proof owner:", proof.owner_ergotree);
    console.log("Reputation boxes:", proof.current_boxes.length);
    console.log("Total supply:", proof.total_amount);
}
```

**Notes:**
- Fetches all unspent boxes associated with the provided token ID.
- Reconstructs the proof using the same logic as `fetchAllUserProofs` and `fetchAllProofs`.
- Type metadata is available only for the formals that the library knows (`typeRegistry`). A box of a type that it does not know gets the type "Unknown Type", and a reader does not use it.
- Returns the first reconstructed proof, since all boxes associated with a token belong to the same reputation proof.

#### `updateReputationProofList`
Searches and updates a list of reputation proofs based on a search term.
```typescript
async function updateReputationProofList(
    explorerUri: string,
    connected: boolean,
    availableTypes: Map<string, OpinionType>,
    search: string | null
): Promise<Map<string, ReputationProof>>
```

#### Contract constants

`ergo_tree`, `ergo_tree_hash` (the template hash that the explorer search needs), `ergo_tree_address` and `protocol_id` (`<hash type>:<digest of the formal of the protocol>`). An application reads these values here and keeps no copy of the protocol file.

#### Types and descriptors
`typeRegistry(...lists)` gives a `Map<string, OpinionType>` with the built-in types (`proof-description`, `proof-by-token`, `plain-text`) and the types that you add. `parseDescriptor(text)` reads a descriptor file (tags, prose and formal) and gives its `digest`. `opinionTypeFromDescriptor(descriptor)` makes an `OpinionType` from it; its `isRepProof` is true only if the line `object` of the formal is `REPUTATION_PROOF_ID_CONCEPT_ID` (`isProofPointer(formal)` tells it). `hasOpinionId(formal)` tells if the line `id` is `OPINION_ID_CONCEPT_ID`, and `opinionId(content)` gives the id of an opinion: the blake2b-256 digest of its content. `OPINION_TYPE_CLASS_ID` is the id of the class that the line `class` of a type has. `registerType(text)` adds a type to the store of the web application (and keeps it in the browser). `PROOF_DESCRIPTION_TYPE_ID`, `PROOF_BY_TOKEN_TYPE_ID` and `PLAIN_TEXT_TYPE_ID` are the ids of the built-in types.

#### `fetchByOpinionId`
Finds the opinions of an id: the boxes of the given types, in mode `id`, whose R9 is the id (32 bytes, or `{ hex }`). It makes one search for each type. An opinion in mode `inline` is not found this way: read the opinions of the type and calculate `opinionId` of each content.
```typescript
async function fetchByOpinionId(
    explorerUri: string,
    type_ids: string[],
    id: Uint8Array | { hex: string },
    availableTypes: Map<string, OpinionType> = typeRegistry(),
    limit?: number
): Promise<RPBox[]>
```

#### `resolveBoxContent` / `resolveProofContents`
Get the content of the boxes in mode `id` from a `ContentStore`. A box uses the bytes of a store only if their digest is R9.
```typescript
async function resolveBoxContent(box: RPBox, store: ContentStore): Promise<RPBox['content']>
async function resolveProofContents(proof: ReputationProof, store: ContentStore): Promise<void>
```

#### `searchBoxes`
Async generator for searching unspent boxes with specific registers.
```typescript
async function* searchBoxes(
    explorerUri: string,
    token_id?: string,
    type_id?: string,     // digest of the formal of the type (R4)
    object_pointer?: ObjectInput,   // Uint8Array or { hex }
    is_locked?: boolean,  // filtered on the client: the explorer cannot filter one Boolean of R6
    polarization?: boolean,
    content?: string | object | Uint8Array,   // text and JSON are UTF-8; bytes are the exact R9
    owner_ergotree?: string,
    limit?: number,
    offset: number = 0
): AsyncGenerator<ApiBox[]>
```

#### `getTimestampFromBlockId`
Gets the timestamp for a specific block.
```typescript
async function getTimestampFromBlockId(explorerUri: string, blockId: string): Promise<number>
```

### Utilities

#### `getAllRPBoxesFromProof`
Extracts all `RPBox` objects from a `ReputationProof`.
```typescript
function getAllRPBoxesFromProof(proof: ReputationProof): RPBox[]
```

#### `getReputationProofFromRPBox`
Finds the parent `ReputationProof` for a given `RPBox`.
```typescript
function getReputationProofFromRPBox(
    box: RPBox,
    proofs: Map<string, ReputationProof>
): ReputationProof | undefined
```

#### `calculate_reputation`
Calculates a basic reputation score based on the burned value of a proof.
```typescript
function calculate_reputation(proof: ReputationProof): number
```

#### `total_burned`
Calculates the total burned ERG value from a `ReputationProof` in nanoERG.
```typescript
function total_burned(proof: ReputationProof): number
```

#### `total_burned_string`
Formats the total burned ERG value into a human-readable string with up to 9 decimal places.
```typescript
function total_burned_string(proof: ReputationProof): string
```

---

## Svelte Components

### `Profile`
A comprehensive view component for displaying and managing a reputation profile.

**Props:**
- `reputationProof`: The `ReputationProof` object to display.
- `userProfiles`: List of other profiles owned by the user (for the switcher).
- `connected`: Boolean indicating if a wallet is connected.
- `title`: Header title (default: "Reputation Profile").
- `subtitle`: Optional subtitle.
- `compact`: Boolean for a more condensed layout.
- `showBoxesSection`: Show/hide the reputation boxes list.
- `showReceivedOpinions`: Show/hide the opinions received section.
- `readOnly`: Disable all interactive actions.
- `allowCreateProfile`: Enable/disable profile creation.
- `allowSacrifice`: Enable/disable asset sacrifice.
- `allowEditBox`: Enable/disable editing existing boxes.
- `allowDeleteBox`: Enable/disable deleting boxes.
- `allowSetMainBox`: Enable/disable setting a box as the main profile box.
- `theme`: Optional `ProfileTheme` object for color customization (see below).

#### Theme Customization

The `theme` prop accepts a partial `ProfileTheme` object. Any omitted keys default to dark mode colors. Available keys:

| Key                | Description              | Dark Default          |
|--------------------|--------------------------|-----------------------|
| `textPrimary`      | Main text color          | `#f0f0f0`             |
| `textSecondary`    | Secondary text color     | `#e2e8f0`             |
| `textMuted`        | Muted/label text color   | `#94a3b8`             |
| `bgCard`           | Card/panel background    | `#262626`             |
| `bgInput`          | Input field background   | `#171717`             |
| `bgHover`          | Hover/subtle background  | `rgba(255,255,255,0.05)` |
| `borderColor`      | Primary border color     | `#404040`             |
| `borderSubtle`     | Subtle border color      | `rgba(255,255,255,0.1)` |
| `accentPrimary`    | Primary accent color     | `#fbbf24`             |
| `accentSecondary`  | Secondary accent color   | `#f59e0b`             |
| `scoreGlow`        | Score glow effect color  | `rgba(251,191,36,0.3)` |

**Light Mode Example:**
```svelte
<Profile
    {reputationProof}
    {userProfiles}
    {connected}
    theme={{
        textPrimary: '#1a1a2e',
        textSecondary: '#334155',
        textMuted: '#64748b',
        bgCard: '#ffffff',
        bgInput: '#f8fafc',
        bgHover: 'rgba(0,0,0,0.04)',
        borderColor: '#e2e8f0',
        borderSubtle: 'rgba(0,0,0,0.08)',
        accentPrimary: '#f59e0b',
        accentSecondary: '#d97706',
        scoreGlow: 'rgba(245,158,11,0.2)',
    }}
/>
```

