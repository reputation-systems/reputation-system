# **Decentralized Reputation System on Ergo**

## GitHub distribution

The repository is configured for two outputs:

- `npm run build` generates the static site in `build/` for GitHub Pages.
- `npm run package` generates the library in `dist/` for external consumption.

### Install directly from GitHub

You can consume the library without publishing to the npm registry:

```bash
npm install github:reputation-systems/sigma-reputation-system
```

For versioned installs, use a tag:

```bash
npm install github:reputation-systems/sigma-reputation-system#v0.0.1
```

The GitHub Actions workflow also creates a `.tgz` package on every run and attaches it to GitHub Releases for tags like `v0.0.1`.

## 1. Summary

This document describes a reputation system on the Ergo blockchain. The system lets an owner make, change and check reputation proofs in a safe and open way.

The system has one ErgoScript contract: the **reputation proof contract**. The protocol is in the descriptor `src/lib/descriptors/ergo-reputation-proof.descriptor`. It is a copy of the descriptor of the same name in `nodo`, with its tags, its prose and its formal. The script of the contract (`src/lib/contracts/reputation_proof.es`) is the script at the end of that descriptor, with no change. A test compiles it and compares the ErgoTree with `contract.ergo_tree` of the descriptor.

An older version of the system used a second contract ("Digital Public Good") for Type NFTs. It is gone. A type now needs no token and no deployment. Boxes of the older contract use another ErgoTree, and this library does not read them.

---

## 2. System Architecture

### 2.1. Opinion types

A type is a **descriptor** whose line `class` is the id of the class `opinion-type` (`OPINION_TYPE_CLASS_ID`). A descriptor has three parts: the **tags**, the **prose** and the **formal**. Only the formal gives the identity of the type: its id is the blake2b-256 digest of the formal. The tags and the prose give context to people and are not a part of the id.

The `R4` register of a box holds the 32 bytes of that digest. Any type can go on the ledger with no deployment. A reader maps `R4` to a type with the formals that it knows. A reader that does not know the formal of an `R4` does not use the opinion. A change to the formal of a type gives another `R4`.

The library has these types, with their descriptors in `src/lib/descriptors/`:

| Type | Use |
| --- | --- |
| `proof-description` | An opinion of a proof about itself: the description that its owner gives. The reserve box holds it (see 2.3). |
| `proof-by-token` | An opinion of one proof about another proof. Its line `object` is the id of the concept `reputation-proof-id`, so the object is a proof id. |
| `plain-text` | An opinion about a text. It has the same id as the descriptor in `nodo`. |

An application keeps the descriptors of its own types in its own repository, and gives them to the library with `typeRegistry(...)` or `registerType(...)`. The "Types" view of the web application shows the known types, and lets the user add a type from a descriptor.

### 2.2. The reputation proof contract

The proof is a token. Each box of the proof holds the proof token as its first token, and holds one opinion. The amount of the token in the box is the weight of the opinion.

| Element | Type | Description |
| --- | --- | --- |
| **Token(0)** | `(Coll[Byte], Long)` | `(proofTokenId, amount)`: the proof token. The amount is the weight. |
| **R4** | `Coll[Byte]` | The digest of the formal of the opinion type. |
| **R5** | `Coll[Byte]` | The object of the opinion, as the type gives it (mode raw), or the digest of the object (mode digest). If R5 is the proof token id, the box is a reserve box. |
| **R6** | `(Boolean, (Boolean, Boolean))` | `(locked, (object_digest, content_digest))`. `locked`: the box is locked. `object_digest`: the mode of R5. `content_digest`: the mode of R9. |
| **R7** | `Coll[Byte]` | The `propositionBytes` of the owner. |
| **R8** | `Boolean` | `true` for a positive opinion. |
| **R9** | `Coll[Byte]` | The content (mode inline), or the digest of the content (mode id). |

**Mode of R5.** In mode **raw** (`object_digest` is `false`), R5 holds the object with no change. In mode **digest** (`object_digest` is `true`), R5 holds the blake2b-256 digest of the object. Use it when the object does not fit in the box, for example a large public key. The library selects the mode with `object_mode` (`raw`, `digest` or `auto`), and `auto` is the default: it uses mode digest above `MAX_RAW_OBJECT_BYTES`. One object is one object in the two modes: its key is the digest of the object (`objectKey`). A search with `object_pointer` asks for the two forms. The object is not in the box in mode digest, so a reader gets it from another source, or it knows only the digest.

**Mode of R9.** In mode **inline** (`content_digest` is `false`), R9 holds the content with no change. A box holds at most 4096 bytes. When the content does not fit, the publisher uses mode **id** (`content_digest` is `true`): R9 holds the blake2b-256 digest of the content, and the content goes in another place. The library selects the mode with `content_mode` (`inline`, `id` or `auto`), and `auto` is the default. In mode `id`, the application gives a `ContentStore`, a source of content by digest. For example, the FILE_SOURCE boxes of `source-application` can be one. A reader uses the bytes of a store only if their digest is R9. If it cannot get the content, the other registers of the box still count.

**Spending rules.**

* **Owner path.** The transaction has an input with the `propositionBytes` of R7 (the script of that input checks the signature). The boxes of the proof in the outputs have the same total amount of the proof token, at least the same total amount of each other token, and at least the same total nanoERG as the boxes of the proof in the inputs. No data input is needed.
* **Locked box.** If `locked` is `true`, the transaction also makes a box of the proof with the same R4, R5, R6, R8 and R9. So the owner cannot unlock the box, cannot change its modes, cannot change its content, and cannot change the polarity of its opinion.
* **ERG top-up path (public).** Anyone can spend a box if the transaction makes exactly one box with the same ErgoTree, the same tokens, the same registers R4 to R9, and at least the same nanoERG.

**Searching.** The explorer search (`POST /api/v1/boxes/unspent/search`) matches R4, R5 and R8 by their value. R6 is one value, so the explorer cannot filter by one of its Booleans: the library filters `locked` and the mode of R5 on the client.

### 2.2.1. Ids of concepts, proof pointers and opinion ids

A formal names a concept by its id, `<Hash.type>:<digest>` (the ids of `nodo`). The library has two:

- `REPUTATION_PROOF_ID_CONCEPT_ID`: if the line `object` of a formal is this id, the object of the opinions of the type is the id of a proof. `isProofPointer(formal)` tells it. A reader does not use a label or the name of a type for this.
- `OPINION_ID_CONCEPT_ID`: if the line `id` of a formal is this id, the opinions of the type have an id. `hasOpinionId(formal)` tells it. The id of an opinion is the blake2b-256 digest of the bytes of its content: `opinionId(content: Uint8Array)`. In mode `id`, R9 is this id, and `fetchByOpinionId(explorerUri, type_ids, id)` finds the boxes of the given types whose R9 is the id.

**The object of an opinion.** The functions that write or search R5 (`create_opinion`, `update_boxes`, `searchBoxes`, `fetchByOpinionId`) take the object as a `Uint8Array`, or as `{ hex: "..." }` for a string in base 16. They do not guess whether a string is base 16 or UTF-8: a text such as `cafe` is both. A plain string is an error.

### 2.3. The reserve box

A box whose R5 is the proof token id is a **reserve box**. It holds the tokens that the owner did not give to an opinion. `create_proof` makes it with the type `proof-description` (`PROOF_DESCRIPTION_TYPE_ID`) as R4: the box holds an opinion of the proof about itself. Its content is the description of the proof that its owner writes (the web application shows it as the profile of the owner).

---

## 3. System Interaction Flow

1. **Creating a proof**: the owner mints the proof token in a reserve box (`create_proof`).
2. **Choosing a type**: any opinion type goes on the ledger with no deployment. The publisher takes the digest of its formal for R4.
3. **Giving an opinion**: the owner moves a part of the weight from the reserve box to a new box with R4, R5, R8 and R9 (`create_opinion`). With `locked`, the opinion cannot be changed after.
4. **Sustaining the system**: community members top up boxes with ERG to keep them alive, with no help from the owner.

---

## 5. Didactic Reasoning: How it Works

To understand the system, it's helpful to look at it through these core concepts:

### 5.1. The Reputation Profile (Identity)
A **Reputation Profile** is not just an account; it is a **Reputation Proof** that points to itself. This self-reference creates a unique identity on the blockchain. Your profile is the anchor for all your other reputation assertions. **SELF boxes** within a profile serve as the primary containers of reputation tokens, allowing you to issue new reputation boxes by distributing tokens from them.

### 5.2. Sacrificed Assets (Commitment)
Why do we "burn" or "sacrifice" ERG and tokens? In a decentralized world, trust must be backed by something tangible. By locking assets into reputation boxes, you are demonstrating **skin in the game**. The more assets you sacrifice, the more "weight" or "responsibility" your profile carries, as it shows you are willing to commit resources to back your claims. **These assets are permanent and can never be withdrawn**, ensuring that the commitment remains as long as the reputation exists (they can only be reduced by the blockchain's storage rent/demurrage mechanism).

### 5.3. Reputation Boxes (Atomic Proofs)
Reputation is not a single number; it's a collection of **Reputation Boxes**. Each box represents a specific piece of information or an opinion, linked to a **Type**. This modularity allows for a rich, multi-faceted reputation that can be updated, expanded, or even partially deleted (returning the tokens to your main profile).

### 5.4. Types (The Standards)
**Types** give the meaning of a reputation box. A type is a descriptor, and its identity is the digest of its formal: two parties that write the same formal get the same type, with no token and no deployment. For example, a "Judge" type or a "Web URL" type tells everyone who reads the data what it represents. A reader that does not know a formal does not use the boxes of that type.

---

## 6. Conclusion

This system introduces a **formally verifiable framework** for decentralized reputation. By identifying a type with the digest of its formal, it gives any party the way to define a new type without a deployment, a token or a permission.

Leveraging Ergo’s **eUTXO model**, the protocol transforms trust assertions into **immutable, community-verifiable, and sustainable digital assets**.
