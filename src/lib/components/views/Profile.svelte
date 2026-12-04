<script lang="ts">
    import { createEventDispatcher, onDestroy } from "svelte";
    import { create_profile } from "$lib/create_profile";
    import { update_opinion } from "$lib/update_opinion";
    import { remove_opinion } from "$lib/remove_opinion";
    import { sacrifice_assets } from "$lib/sacrifice_assets";
    import { PROFILE_TOTAL_SUPPLY } from "$lib/envs";
    import { REPUTATION_PROFILE_TYPE_ID } from "$lib/descriptors";
    import type { ReputationProof, RPBox } from "$lib/ReputationProof";
    import { searchBoxes } from "$lib/fetch";
    import { types } from "$lib/store";
    import type { OpinionType } from "$lib/ReputationProof";
    import {
        TypeChip,
        LockBadge,
        PolarityBadge,
        PointerText,
        ContentView,
        DigestText,
        CopyButton,
        EmptyState,
        Callout,
        PageHeader,
        Skeleton,
        SegmentedTabs,
    } from "$lib/components/ui/descriptor";
    import { Button } from "$lib/components/ui/button";
    import RefreshCw from "lucide-svelte/icons/refresh-cw";
    import UserRound from "lucide-svelte/icons/user-round";
    import Flame from "lucide-svelte/icons/flame";
    import Plus from "lucide-svelte/icons/plus";
    import Star from "lucide-svelte/icons/star";
    import Pencil from "lucide-svelte/icons/pencil";
    import Trash2 from "lucide-svelte/icons/trash-2";
    import X from "lucide-svelte/icons/x";
    import Check from "lucide-svelte/icons/check";
    import ChevronDown from "lucide-svelte/icons/chevron-down";
    import LoaderCircle from "lucide-svelte/icons/loader-circle";
    import Wallet from "lucide-svelte/icons/wallet";
    import Lock from "lucide-svelte/icons/lock";
    import Fingerprint from "lucide-svelte/icons/fingerprint";
    import { convertToRPBox } from "$lib/profileFetch";
    import {
        calculate_reputation,
        total_burned_string,
        total_burned,
    } from "$lib/utils";

    // --- Core Props ---
    export let reputationProof: ReputationProof | null;
    export let userProfiles: ReputationProof[] = [];
    export let connected: boolean;
    export let explorer_uri: string = "https://api.ergoplatform.com";
    export let profile_type_id: string = REPUTATION_PROFILE_TYPE_ID;

    // --- Existing Customization Props ---
    export let title = "Reputation Profile";
    export let showDidacticInfo = true;
    export let visibleTokenTypes: string[] | null = null;

    // --- Section Visibility Props ---
    export let showProfileSwitcher = true;
    export let showSacrificedAssets = true;
    export let showTechnicalDetails = true;
    export let showRefreshButton = true;
    export let showFilters = true;

    // --- Action Control Props ---
    export let showBoxesSection = true;
    export let showReceivedOpinions = true;
    export let allowCreateProfile = true;
    export let allowSacrifice = true;
    export let allowEditBox = true;
    export let allowDeleteBox = true;
    export let allowSetMainBox = true;

    let activeMainTab: "boxes" | "received" = "received";

    // Ensure activeMainTab is valid based on visibility props
    $: if (!showReceivedOpinions && activeMainTab === "received") {
        activeMainTab = "boxes";
    } else if (!showBoxesSection && activeMainTab === "boxes") {
        activeMainTab = "received";
    }

    $: showTabs = showBoxesSection && showReceivedOpinions;

    // --- Visual Customization Props ---
    export let subtitle: string | null = null;
    export let compact = false;
    export let maxBoxesVisible: number | null = null;

    // --- Theme Customization ---
    import type { ProfileTheme } from "../types";

    export let theme: ProfileTheme = {};

    type Rgb = { r: number; g: number; b: number };

    function hexToRgb(value: string): Rgb | null {
        const trimmed = value.trim();
        if (!trimmed.startsWith("#")) return null;

        const hex = trimmed.slice(1);
        if (![3, 4, 6, 8].includes(hex.length)) return null;

        const isShort = hex.length === 3 || hex.length === 4;
        const r = parseInt(
            isShort ? hex[0] + hex[0] : hex.slice(0, 2),
            16
        );
        const g = parseInt(
            isShort ? hex[1] + hex[1] : hex.slice(2, 4),
            16
        );
        const b = parseInt(
            isShort ? hex[2] + hex[2] : hex.slice(4, 6),
            16
        );

        if ([r, g, b].some((channel) => Number.isNaN(channel))) return null;

        return { r, g, b };
    }

    let accentPrimary = "#fbbf24";
    let accentSecondary = "#f59e0b";
    let accentPrimary05 = "rgba(251, 191, 36, 0.05)";
    let accentPrimary10 = "rgba(251, 191, 36, 0.1)";
    let accentPrimary20 = "rgba(251, 191, 36, 0.2)";
    let accentPrimary30 = "rgba(251, 191, 36, 0.3)";
    let scoreGlow = "rgba(251, 191, 36, 0.3)";

    $: {
        accentPrimary = theme.accentPrimary ?? "#fbbf24";
        accentSecondary = theme.accentSecondary ?? "#f59e0b";

        const rgb = hexToRgb(accentPrimary);
        if (rgb) {
            accentPrimary05 = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.05)`;
            accentPrimary10 = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.1)`;
            accentPrimary20 = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.2)`;
            accentPrimary30 = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.3)`;
        } else {
            accentPrimary05 = `color-mix(in srgb, ${accentPrimary} 5%, transparent)`;
            accentPrimary10 = `color-mix(in srgb, ${accentPrimary} 10%, transparent)`;
            accentPrimary20 = `color-mix(in srgb, ${accentPrimary} 20%, transparent)`;
            accentPrimary30 = `color-mix(in srgb, ${accentPrimary} 30%, transparent)`;
        }

        scoreGlow = theme.scoreGlow ?? accentPrimary30;
    }

    $: themeStyles = Object.entries(theme)
        .map(
            ([key, value]) =>
                `--rp-${key.replace(/([A-Z])/g, "-$1").toLowerCase()}: ${value};`,
        )
        .join(" ");

    // Defaults come first so `theme` overrides them (the later declaration
    // wins). A self-referencing `--rp-x: var(--rp-x, ...)` would be a cycle,
    // which makes the variable invalid and drops cards, borders and colors.
    const defaultVars: Record<string, string> = {
        "text-primary": "hsl(var(--foreground))",
        "text-secondary": "hsl(var(--foreground))",
        "text-muted": "hsl(var(--muted-foreground))",
        "bg-card": "hsl(var(--card))",
        "bg-input": "hsl(var(--muted))",
        "bg-page": "transparent",
        "bg-hover": "hsl(var(--accent) / 0.1)",
        "border-color": "hsl(var(--border))",
        "border-subtle": "hsl(var(--border))",
        "positive-color": "#22c55e",
        "main-accent": "#3b82f6",
        "main-accent-soft": "rgba(59, 130, 246, 0.1)",
        "danger-color": "#ef4444",
        "danger-soft": "rgba(239, 68, 68, 0.1)",
        "danger-border": "rgba(239, 68, 68, 0.2)",
        "success-color": "#22c55e",
        "success-soft": "rgba(34, 197, 94, 0.1)",
        "success-border": "rgba(34, 197, 94, 0.2)",
        "self-filter-color": "#10b981",
        "self-filter-soft": "rgba(16, 185, 129, 0.1)",
    };

    $: cssVars = [
        ...Object.entries(defaultVars).map(([k, v]) => `--rp-${k}: ${v}`),
        themeStyles,
        `--rp-accent-primary: ${accentPrimary}`,
        `--rp-accent-secondary: ${accentSecondary}`,
        `--rp-accent-primary-05: ${accentPrimary05}`,
        `--rp-accent-primary-10: ${accentPrimary10}`,
        `--rp-accent-primary-20: ${accentPrimary20}`,
        `--rp-accent-primary-30: ${accentPrimary30}`,
        `--rp-score-glow: ${scoreGlow}`,
    ].join(";");

    // --- Behavior Props ---
    export let readOnly = false;
    export let autoRefresh = false;
    export let refreshInterval = 30000;

    // --- Computed Effective Permissions ---
    $: effectiveAllowCreate = !readOnly && allowCreateProfile;
    $: effectiveAllowSacrifice = !readOnly && allowSacrifice;
    $: effectiveAllowEdit = !readOnly && allowEditBox;
    $: effectiveAllowDelete = !readOnly && allowDeleteBox;
    $: effectiveAllowSetMain = !readOnly && allowSetMainBox;

    const dispatch = createEventDispatcher();

    let isLoading = false;
    let errorMessage = "";
    let successMessage = "";

    let showUpdateBox: RPBox | null = null;
    let newBoxPolarization = true;

    let editingContent = "";
    let editingAmount = 0;
    let editingMaxAmount = 0;

    type EditorMode = "text" | "kv" | "json";
    let editorMode: EditorMode = "text";
    let kvPairs: { key: string; value: string }[] = [];
    const editorModes: [EditorMode, string][] = [
        ["text", "Text"],
        ["kv", "Key-value"],
        ["json", "Advanced JSON"],
    ];

    function openUpdateBox(box: RPBox) {
        showUpdateBox = box;
        editingAmount = box.token_amount;
        editingMaxAmount = box.token_amount + (mainBox?.token_amount || 0);
        editingContent =
            typeof box.content === "object"
                ? JSON.stringify(box.content, null, 2)
                : box.content || "";

        // Initialize KV pairs if it's an object
        if (typeof box.content === "object" && box.content !== null) {
            kvPairs = Object.entries(box.content).map(([k, v]) => ({
                key: k,
                value: typeof v === "object" ? JSON.stringify(v) : String(v),
            }));
            editorMode = "kv";
        } else {
            kvPairs = [];
            editorMode = "text";
        }
    }

    function syncToKV() {
        try {
            const obj = JSON.parse(editingContent);
            if (typeof obj === "object" && obj !== null) {
                kvPairs = Object.entries(obj).map(([k, v]) => ({
                    key: k,
                    value:
                        typeof v === "object" ? JSON.stringify(v) : String(v),
                }));
            }
        } catch (e) {
            // If not valid JSON, we can't sync to KV easily, maybe just leave as is or clear
        }
    }

    function syncFromKV() {
        const obj: any = {};
        kvPairs.forEach((p) => {
            if (p.key) {
                try {
                    obj[p.key] = JSON.parse(p.value);
                } catch (e) {
                    obj[p.key] = p.value;
                }
            }
        });
        editingContent = JSON.stringify(obj, null, 2);
    }

    function setEditorMode(mode: EditorMode) {
        if (mode === "kv") {
            syncToKV();
        } else if (editorMode === "kv") {
            syncFromKV();
        }
        editorMode = mode;
    }

    function addKVPair() {
        kvPairs = [...kvPairs, { key: "", value: "" }];
    }

    function removeKVPair(index: number) {
        kvPairs = kvPairs.filter((_, i) => i !== index);
    }

    function refreshProfile() {
        dispatch("refresh");
        if (
            reputationProof &&
            reputationProof.token_id &&
            showReceivedOpinions
        ) {
            fetchReceivedOpinions(reputationProof.token_id);
        }
    }

    let isSwitcherExpanded = false;

    function toggleSwitcher() {
        isSwitcherExpanded = !isSwitcherExpanded;
    }

    function switchProfile(profile: ReputationProof) {
        dispatch("switchProfile", profile);
        isSwitcherExpanded = false;
    }

    // --- Click Outside Action ---
    function clickOutside(node: HTMLElement, callback: () => void) {
        const handleClick = (event: MouseEvent) => {
            if (
                node &&
                !node.contains(event.target as Node) &&
                !event.defaultPrevented
            ) {
                callback();
            }
        };

        document.addEventListener("click", handleClick, true);

        return {
            destroy() {
                document.removeEventListener("click", handleClick, true);
            },
        };
    }

    // --- Derived State ---
    let selectedMainBoxId: string | null = null;

    $: if (reputationProof) {
        if (
            selectedMainBoxId &&
            !reputationProof.current_boxes.some(
                (b) => b.box_id === selectedMainBoxId,
            )
        ) {
            selectedMainBoxId = null;
        }
    }

    $: mainBox = (() => {
        const selfBoxes =
            reputationProof?.current_boxes.filter(
                (b) => b.object_pointer === reputationProof?.token_id,
            ) || [];

        if (selfBoxes.length === 0) return null;

        if (selectedMainBoxId) {
            const found = selfBoxes.find((b) => b.box_id === selectedMainBoxId);
            if (found) return found;
        }

        // Default: most tokens
        return [...selfBoxes].sort(
            (a, b) => b.token_amount - a.token_amount,
        )[0];
    })();

    // --- Sacrificed Assets Logic ---
    let burnedERG = "0";
    let burnedTokens: {
        tokenId: string;
        amount: number;
        name?: string;
        decimals?: number;
    }[] = [];
    let tokenMetadataCache = new Map<
        string,
        { name: string; decimals?: number }
    >();

    async function fetchTokenMetadata(tokenId: string) {
        if (tokenMetadataCache.has(tokenId)) return;
        try {
            const response = await fetch(`${explorer_uri}/api/v1/tokens/${tokenId}`);
            if (response.ok) {
                const data = await response.json();
                if (data.name) {
                    tokenMetadataCache.set(tokenId, {
                        name: data.name,
                        decimals: data.decimals,
                    });
                    tokenMetadataCache = tokenMetadataCache; // Trigger reactivity
                }
            }
        } catch (e) {
            console.error(`Error fetching metadata for ${tokenId}:`, e);
        }
    }

    $: if (reputationProof) {
        // Calculate total burned ERG (sum of all box values)
        const totalNanoErg = reputationProof.current_boxes.reduce(
            (acc, b) => acc + BigInt(b.box.value),
            BigInt(0),
        );
        burnedERG = (Number(totalNanoErg) / 1000000000).toFixed(4);

        // Aggregate burned tokens (excluding the reputation token itself)
        const tokenMap = new Map<string, number>();
        reputationProof.current_boxes.forEach((box) => {
            box.box.assets.forEach((asset) => {
                if (asset.tokenId !== reputationProof?.token_id) {
                    const current = tokenMap.get(asset.tokenId) || 0;
                    tokenMap.set(asset.tokenId, current + Number(asset.amount));
                }
            });
        });

        burnedTokens = Array.from(tokenMap.entries()).map(
            ([tokenId, amount]) => {
                const metadata = tokenMetadataCache.get(tokenId);
                if (!metadata) fetchTokenMetadata(tokenId);
                return {
                    tokenId,
                    amount,
                    name: metadata?.name || tokenId.substring(0, 8) + "...",
                    decimals: metadata?.decimals || 0,
                };
            },
        );
    }

    // --- Filtering Logic ---
    // The filter key of a type is its digest (type id): two types can share a name.
    const ALL_TYPES = "All";
    const OTHERS_TYPE = "Others";
    let selectedType: string = ALL_TYPES;
    let showOnlySelf = false;
    let lockedFilter: "all" | "locked" | "unlocked" = "all";
    let showAllBoxes = false;

    type TypeOption = { key: string; name: string; type: OpinionType; known: boolean };

    function isKnownType(t: OpinionType | null | undefined): t is OpinionType {
        return !!t && !!t.formal;
    }

    let typeOptions: TypeOption[] = [];
    $: if (reputationProof) {
        const seen = new Map<string, TypeOption>();
        reputationProof.current_boxes.forEach((box) => {
            const t = box.type;
            const key = t?.id ?? "";
            if (!seen.has(key)) {
                seen.set(key, {
                    key,
                    name: isKnownType(t) ? t.name : "Unknown type",
                    type: t,
                    known: isKnownType(t),
                });
            }
        });
        typeOptions = Array.from(seen.values()).sort((a, b) =>
            a.name.localeCompare(b.name),
        );
    }

    $: displayedTypes = visibleTokenTypes
        ? typeOptions.filter((t) => visibleTokenTypes.includes(t.name))
        : typeOptions;

    $: hasOthers = visibleTokenTypes
        ? typeOptions.some((t) => !visibleTokenTypes.includes(t.name))
        : false;

    $: filteredBoxes =
        reputationProof?.current_boxes.filter((box) => {
            const typeName = isKnownType(box.type)
                ? box.type.name
                : "Unknown type";
            const matchesType =
                selectedType === ALL_TYPES ||
                (selectedType === OTHERS_TYPE &&
                    visibleTokenTypes &&
                    !visibleTokenTypes.includes(typeName)) ||
                (box.type?.id ?? "") === selectedType;
            const matchesSelf =
                !showOnlySelf ||
                box.object_pointer === reputationProof?.token_id;
            const matchesLocked =
                lockedFilter === "all" ||
                (lockedFilter === "locked" && box.is_locked) ||
                (lockedFilter === "unlocked" && !box.is_locked);
            return matchesType && matchesSelf && matchesLocked;
        }) ?? [];

    $: hasActiveFilters =
        selectedType !== ALL_TYPES || showOnlySelf || lockedFilter !== "all";

    function clearFilters() {
        selectedType = ALL_TYPES;
        showOnlySelf = false;
        lockedFilter = "all";
    }

    // --- MaxBoxesVisible Logic ---
    $: displayedBoxes =
        maxBoxesVisible && !showAllBoxes
            ? filteredBoxes.slice(0, maxBoxesVisible)
            : filteredBoxes;

    $: hasMoreBoxes =
        !!maxBoxesVisible &&
        !showAllBoxes &&
        filteredBoxes.length > maxBoxesVisible;

    // --- Delete confirmation ---
    let confirmDeleteId: string | null = null;

    // --- Own proofs by id (for proof pointers) ---
    $: knownProofs = new Map<string, ReputationProof>(
        userProfiles.map((p) => [p.token_id, p]),
    );

    function openProof(id: string) {
        const p = knownProofs.get(id);
        if (p) switchProfile(p);
    }

    function shortScore(id: string): string {
        return ((issuerReputations.get(id) || 0) / 1000000000).toFixed(2);
    }

    // --- Feedback ---
    $: successTx = successMessage.match(/[0-9a-fA-F]{64}/)?.[0] ?? "";
    $: successText = successTx
        ? successMessage.replace(successTx, "").replace(/[:\s]+$/, "")
        : successMessage;

    $: profileTypeOf = (id: string) => $types.get(id);

    const pill =
        "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors sm:min-h-9";
    const pillOff =
        "border-border bg-background text-foreground hover:bg-accent";
    const pillOn = "border-primary bg-primary/15 text-amber-text font-medium";
    const fieldCls =
        "border-input bg-background text-base sm:text-sm flex h-11 w-full rounded-md border px-3 py-2 sm:h-10";

    // --- Actions ---
    async function handleCreateProfile() {
        isLoading = true;
        errorMessage = "";
        try {
            const txId = await create_profile(
                explorer_uri,
                PROFILE_TOTAL_SUPPLY,
                profile_type_id,
                "Anonymous",
            );
            if (txId) {
                successMessage = `Profile creation transaction submitted: ${txId}`;
            }
        } catch (e: any) {
            errorMessage = `Error creating profile: ${e.message}`;
        } finally {
            isLoading = false;
        }
    }

    async function handleUpdateBox(box: RPBox) {
        if (!reputationProof) return;
        isLoading = true;
        errorMessage = "";

        let finalContent: any = editingContent;
        if (editorMode === "kv") {
            syncFromKV();
            finalContent = JSON.parse(editingContent);
        } else {
            try {
                finalContent = JSON.parse(editingContent);
            } catch (e) {
                // Not JSON, keep as string
            }
        }

        const mainBoxUsed =
            mainBox && editingAmount !== box.token_amount ? mainBox : undefined;

        try {
            const txId = await update_opinion(
                explorer_uri,
                box,
                box.polarization,
                finalContent,
                editingAmount - box.token_amount,
                0n,
                false,
                mainBoxUsed,
            );
            if (txId) {
                successMessage = `Update box transaction submitted: ${txId}`;
                showUpdateBox = null;
            }
        } catch (e: any) {
            errorMessage = `Error updating box: ${e.message}`;
        } finally {
            isLoading = false;
        }
    }

    async function handleDeleteBox(box: RPBox) {
        if (!reputationProof || !mainBox) return;
        confirmDeleteId = null;

        isLoading = true;
        errorMessage = "";
        try {
            const txId = await remove_opinion(explorer_uri, box, mainBox);
            if (txId) {
                successMessage = `Delete box transaction submitted: ${txId}`;
            }
        } catch (e: any) {
            errorMessage = `Error deleting box: ${e.message}`;
        } finally {
            isLoading = false;
        }
    }

    function toggleLockedFilter(value: "locked" | "unlocked") {
        if (lockedFilter === value) {
            lockedFilter = "all";
        } else {
            lockedFilter = value;
        }
    }

    // --- Sacrifice Assets ---
    let showSacrificeForm = false;
    let sacrificeERG = 0;
    let sacrificeTokens: {
        tokenId: string;
        amount: number;
        name?: string;
        maxAmount: number;
        decimals?: number;
    }[] = [];
    let walletTokens: { tokenId: string; amount: number; name?: string }[] = [];
    let showTokenSelector = false;

    async function fetchWalletTokens() {
        try {
            // @ts-ignore
            const utxos = await ergo.get_utxos();
            const tokenMap = new Map<
                string,
                { tokenId: string; amount: number }
            >();
            for (const utxo of utxos) {
                for (const asset of utxo.assets) {
                    const current = tokenMap.get(asset.tokenId) || {
                        tokenId: asset.tokenId,
                        amount: 0,
                    };
                    tokenMap.set(asset.tokenId, {
                        tokenId: asset.tokenId,
                        amount: current.amount + Number(asset.amount),
                    });
                }
            }
            walletTokens = Array.from(tokenMap.values()).map((t) => {
                const metadata = tokenMetadataCache.get(t.tokenId);
                if (!metadata) fetchTokenMetadata(t.tokenId);
                return {
                    ...t,
                    name: metadata?.name || t.tokenId.substring(0, 8) + "...",
                };
            });
        } catch (e) {
            console.error("Error fetching wallet tokens:", e);
        }
    }

    function addTokenToSacrifice(token: {
        tokenId: string;
        amount: number;
        name?: string;
        decimals?: number;
    }) {
        if (sacrificeTokens.some((t) => t.tokenId === token.tokenId)) return;
        sacrificeTokens = [
            ...sacrificeTokens,
            {
                tokenId: token.tokenId,
                amount: 0,
                name: token.name,
                maxAmount: token.amount,
                decimals: token.decimals || 0,
            },
        ];
        showTokenSelector = false;
    }

    function removeTokenFromSacrifice(tokenId: string) {
        sacrificeTokens = sacrificeTokens.filter((t) => t.tokenId !== tokenId);
    }

    async function handleSacrifice() {
        if (!reputationProof || !mainBox) return;
        isLoading = true;
        errorMessage = "";

        // ERG has 9 decimals
        const extra_erg = BigInt(Math.round(sacrificeERG * 1000000000));
        const extra_tokens = sacrificeTokens
            .filter((t) => t.amount > 0)
            .map((t) => ({
                tokenId: t.tokenId,
                // Tokens can have decimals too, but for now we use raw amount if not specified
                amount: BigInt(
                    Math.round(t.amount * Math.pow(10, t.decimals || 0)),
                ),
            }));

        try {
            const txId = await sacrifice_assets(
                explorer_uri,
                mainBox,
                extra_erg,
                extra_tokens,
            );
            if (txId) {
                successMessage = `Sacrifice transaction submitted: ${txId}`;
                showSacrificeForm = false;
                sacrificeERG = 0;
                sacrificeTokens = [];
            }
        } catch (e: any) {
            errorMessage = `Error sacrificing assets: ${e.message}`;
        } finally {
            isLoading = false;
        }
    }

    $: if (showSacrificeForm) {
        fetchWalletTokens();
    }

    // --- Received Opinions Logic ---
    let receivedOpinions: RPBox[] = [];
    let isFetchingOpinions = false;
    let issuerReputations = new Map<string, number>();

    async function fetchReceivedOpinions(tokenId: string) {
        isFetchingOpinions = true;
        receivedOpinions = [];
        try {
            const generator = searchBoxes(
                explorer_uri,
                undefined,
                undefined,
                tokenId,
            );

            let allFetched: RPBox[] = [];
            for await (const apiBoxes of generator) {
                const parsed = apiBoxes
                    .map((box) => {
                        if (box.assets[0].tokenId === tokenId) return null;
                        return convertToRPBox(
                            box,
                            box.assets[0].tokenId,
                            $types,
                        );
                    })
                    .filter((b) => b !== null) as RPBox[];
                allFetched = [...allFetched, ...parsed];
            }
            receivedOpinions = allFetched;

            // Fetch reputations for all unique issuers
            const uniqueIssuers = [
                ...new Set(receivedOpinions.map((o) => o.token_id)),
            ];
            await fetchIssuerReputations(uniqueIssuers);
        } catch (e) {
            console.error("Error fetching received opinions:", e);
        } finally {
            isFetchingOpinions = false;
        }
    }

    async function fetchIssuerReputations(issuerIds: string[]) {
        for (const id of issuerIds) {
            if (issuerReputations.has(id)) continue;
            try {
                const response = await fetch(
                    `${explorer_uri}/api/v1/boxes/unspent/byTokenId/${id}`,
                );
                if (response.ok) {
                    const data = await response.json();
                    const totalBurned = data.items.reduce(
                        (acc: bigint, box: any) => acc + BigInt(box.value),
                        0n,
                    );
                    issuerReputations.set(id, Number(totalBurned));
                    issuerReputations = issuerReputations; // Trigger reactivity
                }
            } catch (e) {
                console.error(`Error fetching reputation for issuer ${id}:`, e);
            }
        }
    }

    $: profileScore = (() => {
        if (!reputationProof) return 0;
        let score = total_burned(reputationProof);

        receivedOpinions.forEach((op) => {
            const issuerRep = issuerReputations.get(op.token_id) || 0;
            const weight = issuerRep / 1000000000; // Normalize by 1 ERG
            const contribution = op.token_amount * weight;
            if (op.polarization) {
                score += contribution;
            } else {
                score -= contribution;
            }
        });

        return score;
    })();

    $: if (
        reputationProof &&
        reputationProof.token_id &&
        showReceivedOpinions
    ) {
        fetchReceivedOpinions(reputationProof.token_id);
    }

    // --- Auto-Refresh Logic ---
    let refreshTimer: ReturnType<typeof setInterval> | null = null;

    $: if (autoRefresh && refreshInterval > 0) {
        if (refreshTimer) clearInterval(refreshTimer);
        refreshTimer = setInterval(refreshProfile, refreshInterval);
    } else if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
    }

    onDestroy(() => {
        if (refreshTimer) clearInterval(refreshTimer);
    });
</script>

<div
    class="profile-container mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6"
    class:compact
    style={cssVars}
>
    <PageHeader
        {title}
        subtitle={subtitle ||
            (reputationProof
                ? "Manage your reputation proof, the opinions you issue and the ones you receive."
                : connected
                  ? "Create your profile to start building reputation."
                  : "Connect your wallet to view or create your profile.")}
    >
        <svelte:fragment slot="actions">
            {#if connected && reputationProof && showRefreshButton}
                <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label="Refresh profile"
                    title="Refresh profile"
                    disabled={isLoading || isFetchingOpinions}
                    on:click={refreshProfile}
                >
                    <RefreshCw
                        class="h-4 w-4 {isFetchingOpinions ? 'animate-spin' : ''}"
                        aria-hidden="true"
                    />
                </Button>
            {/if}
        </svelte:fragment>
    </PageHeader>

    <div aria-live="polite" class="space-y-3">
        {#if reputationProof}
            {#if successMessage}
                <Callout tone="success" title="Transaction submitted">
                    {successText}
                    {#if successTx}<span class="mt-1 block"
                            ><DigestText value={successTx} head={10} tail={8} /></span
                        >{/if}
                    <span class="mt-1 block text-xs"
                        >It appears here after the network confirms it.</span
                    >
                </Callout>
            {/if}
            {#if errorMessage}
                <Callout tone="danger" title="Something went wrong"
                    >{errorMessage}</Callout
                >
            {/if}
        {/if}
    </div>

    {#if !connected}
        <EmptyState
            title="Wallet not connected"
            description="Connect your wallet to view or create your reputation profile. Use the Connect button in the header."
        >
            <Wallet slot="icon" class="h-5 w-5" aria-hidden="true" />
        </EmptyState>
    {:else}
        {#if showProfileSwitcher && reputationProof}
            <div class="relative">
                <div class="card-surface flex items-center gap-3 !p-3 sm:!p-3">
                    <button
                        type="button"
                        class="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md text-left"
                        aria-expanded={isSwitcherExpanded}
                        aria-controls="profile-switcher-list"
                        on:click={toggleSwitcher}
                    >
                        <span
                            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-amber-text"
                        >
                            <UserRound class="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span class="min-w-0 flex-1 space-y-0.5">
                            <span class="block text-xs text-muted-foreground"
                                >Active proof{userProfiles.length > 1
                                    ? ` (${userProfiles.length} available)`
                                    : ""}</span
                            >
                            <span class="flex min-w-0 flex-wrap items-center gap-x-2">
                                {#if reputationProof.types && reputationProof.types.length > 0}
                                    {#each reputationProof.types as t}
                                        <TypeChip
                                            type={isKnownType(t) ? t : null}
                                            digest={t.id}
                                            showDigest={false}
                                            compact
                                        />
                                    {/each}
                                {:else}
                                    <span class="text-sm font-semibold">Untyped proof</span>
                                {/if}
                                <span class="mono-digest text-muted-foreground"
                                    >{reputationProof.token_id.substring(0, 8)}…</span
                                >
                            </span>
                        </span>
                        <ChevronDown
                            class="h-4 w-4 shrink-0 text-muted-foreground transition-transform {isSwitcherExpanded
                                ? 'rotate-180'
                                : ''}"
                            aria-hidden="true"
                        />
                    </button>
                    {#if effectiveAllowCreate}
                        <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label="Create a new reputation proof"
                            title="Create a new reputation proof"
                            disabled={isLoading}
                            on:click={handleCreateProfile}
                        >
                            {#if isLoading}
                                <LoaderCircle class="h-4 w-4 animate-spin" aria-hidden="true" />
                            {:else}
                                <Plus class="h-4 w-4" aria-hidden="true" />
                            {/if}
                        </Button>
                    {/if}
                </div>

                {#if isSwitcherExpanded}
                    <div
                        id="profile-switcher-list"
                        class="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-[var(--radius)] border border-border bg-popover p-1 shadow-pop"
                    >
                        <p class="px-3 py-2 section-title">Select a proof</p>
                        <ul class="space-y-1">
                            {#each userProfiles as profile}
                                {@const active =
                                    reputationProof?.token_id === profile.token_id}
                                <li>
                                    <button
                                        type="button"
                                        class="flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-accent {active
                                            ? 'bg-primary/10'
                                            : ''}"
                                        aria-current={active ? "true" : undefined}
                                        on:click={() => switchProfile(profile)}
                                    >
                                        <span class="min-w-0 flex-1 space-y-0.5">
                                            <span class="flex flex-wrap items-center gap-x-2">
                                                {#if profile.types && profile.types.length > 0}
                                                    {#each profile.types as t}
                                                        <TypeChip
                                                            type={isKnownType(t) ? t : null}
                                                            digest={t.id}
                                                            showDigest={false}
                                                            compact
                                                        />
                                                    {/each}
                                                {:else}
                                                    <span class="text-sm font-semibold">Untyped proof</span>
                                                {/if}
                                                <span class="mono-digest text-muted-foreground"
                                                    >{profile.token_id.substring(0, 8)}…</span
                                                >
                                            </span>
                                            <span class="block text-xs text-muted-foreground">
                                                {(
                                                    Number(
                                                        profile.current_boxes.reduce(
                                                            (acc, b) => acc + BigInt(b.box.value),
                                                            BigInt(0),
                                                        ),
                                                    ) / 1000000000
                                                ).toFixed(4)} ERG burned
                                            </span>
                                        </span>
                                        {#if active}
                                            <Check class="h-4 w-4 text-amber-text" aria-label="Active" />
                                        {/if}
                                    </button>
                                </li>
                            {/each}
                        </ul>
                    </div>
                {/if}
            </div>
        {/if}

        {#if isLoading && !reputationProof}
            <div aria-busy="true" class="space-y-3">
                <span class="sr-only">Loading profile…</span>
                <Skeleton class="h-20 w-full" />
                <Skeleton class="h-32 w-full" />
            </div>
        {:else if !reputationProof}
            <EmptyState
                title="No reputation profile yet"
                description="A profile is a reputation proof whose type is the digest of the Reputation Profile descriptor. It takes one transaction and needs no token or deployment. You can then issue and receive opinions."
            >
                <UserRound slot="icon" class="h-5 w-5" aria-hidden="true" />
                <svelte:fragment slot="actions">
                    {#if effectiveAllowCreate}
                        <Button disabled={isLoading} on:click={handleCreateProfile}>
                            {#if isLoading}
                                <LoaderCircle class="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                                Creating…
                            {:else}
                                Create profile
                            {/if}
                        </Button>
                    {/if}
                </svelte:fragment>
            </EmptyState>
            <p class="help-text -mt-3 text-center">
                The proof is created with the name “Anonymous”. This name is written on the ledger.
            </p>
            {#if successMessage}
                <Callout tone="success" title="Transaction submitted">
                    {successText}
                    {#if successTx}<span class="mt-1 block"
                            ><DigestText value={successTx} head={10} tail={8} /></span
                        >{/if}
                    <span class="mt-1 block text-xs"
                        >Your profile appears here after the network confirms it.</span
                    >
                </Callout>
            {/if}
            {#if errorMessage}
                <Callout tone="danger" title="Could not create the profile"
                    >{errorMessage}</Callout
                >
            {/if}
        {:else}
            <!-- Stats -->
            <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div class="card-surface space-y-1">
                    <dt class="section-title">Reputation score</dt>
                    <dd class="text-2xl font-semibold tabular-nums">
                        {(profileScore / 1000000000).toFixed(4)}
                        <span class="text-base font-medium text-amber-text">Σ</span>
                    </dd>
                    <dd class="help-text !text-xs">Burned ERG plus the weighted opinions received.</dd>
                </div>
                <div class="card-surface space-y-1">
                    <dt class="section-title">ERG burned</dt>
                    <dd class="text-2xl font-semibold tabular-nums">
                        {burnedERG} <span class="text-base font-medium text-muted-foreground">ERG</span>
                    </dd>
                    <dd class="help-text !text-xs">Permanent backing of this proof.</dd>
                </div>
                <div class="card-surface space-y-1">
                    <dt class="section-title">Opinions received</dt>
                    <dd class="text-2xl font-semibold tabular-nums">
                        {#if isFetchingOpinions}
                            <Skeleton class="inline-block h-7 w-10 align-middle" />
                        {:else}
                            {receivedOpinions.length}
                        {/if}
                    </dd>
                    <dd class="help-text !text-xs">From other proofs, any type.</dd>
                </div>
            </dl>

            {#if showSacrificedAssets}
                <section class="card-surface space-y-4" aria-labelledby="sacrificed-title">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div class="flex min-w-0 items-center gap-3">
                            <span
                                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-amber-text"
                            >
                                <Flame class="h-4 w-4" aria-hidden="true" />
                            </span>
                            <h2 id="sacrificed-title" class="text-lg font-semibold">
                                Sacrificed assets
                            </h2>
                        </div>
                        {#if effectiveAllowSacrifice}
                            <Button
                                variant="outline"
                                size="sm"
                                aria-expanded={showSacrificeForm}
                                on:click={() => (showSacrificeForm = !showSacrificeForm)}
                            >
                                <Plus class="mr-1.5 h-4 w-4" aria-hidden="true" />
                                Sacrifice more
                            </Button>
                        {/if}
                    </div>
                    {#if showDidacticInfo}
                        <p class="help-text">
                            Burned ERG and tokens back your proof. They are permanent and can
                            never be withdrawn (except for storage rent).
                        </p>
                    {/if}

                    {#if showSacrificeForm}
                        <form
                            class="nested-block space-y-4 rounded-md bg-muted p-3 sm:p-4"
                            on:submit|preventDefault={handleSacrifice}
                        >
                            <div>
                                <h3 class="text-base font-semibold">Sacrifice assets</h3>
                                <p class="help-text">
                                    Add ERG or tokens to your main reputation box. This is permanent
                                    and cannot be undone.
                                </p>
                            </div>

                            <div class="space-y-1.5">
                                <label for="sacrifice-erg" class="field-label">Extra ERG</label>
                                <input
                                    id="sacrifice-erg"
                                    class={fieldCls}
                                    type="number"
                                    min="0"
                                    step="0.000000001"
                                    inputmode="decimal"
                                    bind:value={sacrificeERG}
                                    placeholder="0.000000000"
                                    aria-describedby="sacrifice-erg-help"
                                />
                                <p id="sacrifice-erg-help" class="help-text">
                                    ERG leaves your wallet and is burned into the proof.
                                </p>
                            </div>

                            <div class="space-y-2">
                                <p class="field-label">Tokens to sacrifice</p>
                                {#each sacrificeTokens as token}
                                    <div class="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background p-2">
                                        <div class="min-w-0 flex-1 basis-40">
                                            <p class="truncate text-sm font-medium" title={token.tokenId}>
                                                {token.name}
                                            </p>
                                            <p class="text-xs text-muted-foreground">Max: {token.maxAmount}</p>
                                        </div>
                                        <input
                                            class="{fieldCls} !w-28"
                                            type="number"
                                            min="0"
                                            bind:value={token.amount}
                                            max={token.maxAmount}
                                            placeholder="Amount"
                                            aria-label="Amount of {token.name}"
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label="Remove {token.name}"
                                            on:click={() => removeTokenFromSacrifice(token.tokenId)}
                                        >
                                            <X class="h-4 w-4" aria-hidden="true" />
                                        </Button>
                                    </div>
                                {/each}

                                <div
                                    class="relative"
                                    use:clickOutside={() => (showTokenSelector = false)}
                                >
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        aria-expanded={showTokenSelector}
                                        on:click={(e) => {
                                            e.stopPropagation();
                                            showTokenSelector = !showTokenSelector;
                                        }}
                                    >
                                        <Plus class="mr-1.5 h-4 w-4" aria-hidden="true" />
                                        Add token from wallet
                                    </Button>

                                    {#if showTokenSelector}
                                        <div
                                            class="absolute left-0 top-full z-20 mt-2 max-h-60 w-full max-w-sm overflow-y-auto rounded-[var(--radius)] border border-border bg-popover p-1 shadow-pop"
                                        >
                                            {#if walletTokens.length === 0}
                                                <p class="help-text p-3">No tokens found in your wallet.</p>
                                            {:else}
                                                {#each walletTokens as token}
                                                    <button
                                                        type="button"
                                                        class="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 text-left text-sm hover:bg-accent disabled:opacity-50"
                                                        on:click={() => addTokenToSacrifice(token)}
                                                        disabled={sacrificeTokens.some(
                                                            (t) => t.tokenId === token.tokenId,
                                                        )}
                                                    >
                                                        <span class="truncate">{token.name}</span>
                                                        <span class="mono-digest text-muted-foreground">{token.amount}</span>
                                                    </button>
                                                {/each}
                                            {/if}
                                        </div>
                                    {/if}
                                </div>
                            </div>

                            <div class="flex flex-wrap items-center gap-2">
                                <Button type="submit" disabled={isLoading}>
                                    {#if isLoading}
                                        <LoaderCircle class="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                                    {/if}
                                    Confirm sacrifice
                                </Button>
                                <Button variant="ghost" on:click={() => (showSacrificeForm = false)}>
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    {/if}

                    <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <li class="nested-block rounded-md bg-muted p-3">
                            <p class="flex items-center gap-2 text-xs text-muted-foreground">
                                <Flame class="h-3.5 w-3.5 text-amber-text" aria-hidden="true" />
                                Burned · native currency
                            </p>
                            <p class="mt-1 text-xl font-semibold tabular-nums">
                                {burnedERG} <span class="text-sm font-medium text-muted-foreground">ERG</span>
                            </p>
                        </li>
                        {#each burnedTokens as token}
                            <li class="nested-block min-w-0 rounded-md bg-muted p-3">
                                <p class="flex items-center gap-2 text-xs text-muted-foreground">
                                    <Flame class="h-3.5 w-3.5 text-amber-text" aria-hidden="true" />
                                    Burned · token
                                </p>
                                <p class="mt-1 truncate text-sm font-medium" title={token.tokenId}>
                                    {token.name}
                                </p>
                                <p class="text-xl font-semibold tabular-nums">{token.amount}</p>
                            </li>
                        {/each}
                    </ul>
                </section>
            {/if}

            {#if showTechnicalDetails}
                <details class="card-surface group !py-2 sm:!py-2">
                    <summary
                        class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium"
                    >
                        Technical details
                        <ChevronDown
                            class="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180"
                            aria-hidden="true"
                        />
                    </summary>
                    <dl class="mt-3 space-y-4">
                        <div class="space-y-1">
                            <dt class="field-label">Proof id (token id)</dt>
                            <dd><DigestText value={reputationProof.token_id} head={12} tail={10} /></dd>
                            <dd class="help-text">
                                The handle of this proof. Others use it to give you opinions.
                            </dd>
                        </div>
                        <div class="space-y-1">
                            <dt class="field-label">Profile type</dt>
                            <dd>
                                <TypeChip
                                    type={profileTypeOf(profile_type_id) ?? null}
                                    digest={profile_type_id}
                                />
                            </dd>
                            <dd class="help-text">
                                The type id is the blake2b-256 digest of the descriptor's formal.
                                It needs no token and no deployment.
                            </dd>
                        </div>
                    </dl>
                </details>
            {/if}

            {#if showTabs}
                <SegmentedTabs
                    label="Profile sections"
                    value={activeMainTab}
                    items={[
                        {
                            id: "received",
                            label: "Opinions received",
                            sub: "What others say about you",
                            count: receivedOpinions.length,
                        },
                        {
                            id: "boxes",
                            label: "Reputation boxes",
                            sub: "Your reserve and opinions you issue",
                            count: reputationProof.current_boxes.length,
                        },
                    ]}
                    on:change={(e) => (activeMainTab = e.detail === "boxes" ? "boxes" : "received")}
                />
            {/if}

            {#if activeMainTab === "received" && showReceivedOpinions}
                <section
                    class="space-y-4"
                    role={showTabs ? "tabpanel" : undefined}
                    aria-labelledby={showTabs ? "tab-received" : undefined}
                    aria-label={showTabs ? undefined : "Opinions received"}
                    aria-busy={isFetchingOpinions}
                >
                    {#if showDidacticInfo}
                        <p class="help-text">
                            Opinions issued by other proofs about this profile. A reader only uses
                            the ones whose type it knows.
                        </p>
                    {/if}

                    {#if isFetchingOpinions}
                        <span class="sr-only">Fetching opinions…</span>
                        <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
                            <Skeleton class="h-40 w-full" />
                            <Skeleton class="h-40 w-full" />
                        </div>
                    {:else if receivedOpinions.length === 0}
                        <EmptyState
                            title="No opinions received yet"
                            description="Nobody has issued an opinion about this proof. Share your proof id so others can submit one."
                        >
                            <svelte:fragment slot="actions">
                                <CopyButton
                                    text={reputationProof.token_id}
                                    label="Copy proof id"
                                    size="md"
                                />
                                <span class="text-sm text-muted-foreground">Copy proof id</span>
                            </svelte:fragment>
                        </EmptyState>
                    {:else}
                        <ul class="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
                            {#each receivedOpinions as box (box.box_id)}
                                <li
                                    class="card-surface min-w-0 space-y-3 border-l-4 {box.polarization
                                        ? 'border-l-positive'
                                        : 'border-l-negative'}"
                                >
                                    <div class="flex flex-wrap items-start justify-between gap-2">
                                        <div class="min-w-0 flex-1">
                                            <TypeChip
                                                type={isKnownType(box.type) ? box.type : null}
                                                digest={box.type?.id}
                                            />
                                        </div>
                                        <div class="flex flex-wrap items-center gap-1.5">
                                            <PolarityBadge positive={box.polarization} />
                                            <LockBadge locked={box.is_locked} />
                                        </div>
                                    </div>
                                    <dl class="space-y-2 text-sm">
                                        <div class="space-y-0.5">
                                            <dt class="text-xs text-muted-foreground">Issued by</dt>
                                            <dd class="flex flex-wrap items-center gap-2">
                                                <DigestText value={box.token_id} />
                                                <span
                                                    class="badge border-border bg-muted text-muted-foreground"
                                                    title="Reputation of the issuer"
                                                    >{shortScore(box.token_id)} Σ</span
                                                >
                                            </dd>
                                        </div>
                                        <div class="space-y-0.5">
                                            <dt class="text-xs text-muted-foreground">Content</dt>
                                            <dd>
                                                <ContentView
                                                    content={box.content}
                                                    mode={box.content_mode}
                                                    digest={box.content_digest ?? undefined}
                                                />
                                            </dd>
                                        </div>
                                        <div class="space-y-0.5">
                                            <dt class="text-xs text-muted-foreground">Supply</dt>
                                            <dd class="tabular-nums">{box.token_amount}</dd>
                                        </div>
                                    </dl>
                                </li>
                            {/each}
                        </ul>
                    {/if}
                </section>
            {/if}

            {#if activeMainTab === "boxes" && showBoxesSection}
                <section
                    class="space-y-4"
                    role={showTabs ? "tabpanel" : undefined}
                    aria-labelledby={showTabs ? "tab-boxes" : undefined}
                    aria-label={showTabs ? undefined : "Reputation boxes"}
                >
                    {#if showDidacticInfo}
                        <p class="help-text">
                            Each box is one opinion or claim, typed by the digest of a descriptor's
                            formal. Locked boxes can never be unlocked, changed or deleted.
                        </p>
                    {/if}

                    {#if showFilters}
                        <div class="space-y-3">
                            <div class="space-y-1.5">
                                <p class="section-title" id="filter-type-label">Type</p>
                                <div
                                    class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
                                    role="group"
                                    aria-labelledby="filter-type-label"
                                >
                                    <button
                                        type="button"
                                        class="{pill} {selectedType === ALL_TYPES ? pillOn : pillOff}"
                                        aria-pressed={selectedType === ALL_TYPES}
                                        on:click={() => (selectedType = ALL_TYPES)}
                                    >
                                        All
                                    </button>
                                    {#each displayedTypes as opt (opt.key)}
                                        <button
                                            type="button"
                                            class="{pill} {selectedType === opt.key ? pillOn : pillOff}"
                                            aria-pressed={selectedType === opt.key}
                                            title={opt.known ? opt.type.description : "Not in your types"}
                                            on:click={() => (selectedType = opt.key)}
                                        >
                                            <span class="max-w-[12rem] truncate">{opt.name}</span>
                                            {#if opt.key}<span class="mono-digest text-muted-foreground"
                                                    >{opt.key.slice(0, 6)}</span
                                                >{/if}
                                        </button>
                                    {/each}
                                    {#if hasOthers}
                                        <button
                                            type="button"
                                            class="{pill} {selectedType === OTHERS_TYPE ? pillOn : pillOff}"
                                            aria-pressed={selectedType === OTHERS_TYPE}
                                            title="Types not in the visible list"
                                            on:click={() => (selectedType = OTHERS_TYPE)}
                                        >
                                            Others
                                        </button>
                                    {/if}
                                </div>
                            </div>

                            <div class="space-y-1.5">
                                <p class="section-title" id="filter-show-label">Show</p>
                                <div
                                    class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
                                    role="group"
                                    aria-labelledby="filter-show-label"
                                >
                                    <button
                                        type="button"
                                        class="{pill} {showOnlySelf ? pillOn : pillOff}"
                                        aria-pressed={showOnlySelf}
                                        title="Boxes that point back to your own proof: your reserve of supply"
                                        on:click={() => (showOnlySelf = !showOnlySelf)}
                                    >
                                        <Fingerprint class="h-3.5 w-3.5" aria-hidden="true" />
                                        This profile only
                                    </button>
                                    <button
                                        type="button"
                                        class="{pill} {lockedFilter === 'locked' ? pillOn : pillOff}"
                                        aria-pressed={lockedFilter === "locked"}
                                        on:click={() => toggleLockedFilter("locked")}
                                    >
                                        <Lock class="h-3.5 w-3.5" aria-hidden="true" />
                                        Locked
                                    </button>
                                    <button
                                        type="button"
                                        class="{pill} {lockedFilter === 'unlocked' ? pillOn : pillOff}"
                                        aria-pressed={lockedFilter === "unlocked"}
                                        on:click={() => toggleLockedFilter("unlocked")}
                                    >
                                        Unlocked
                                    </button>
                                </div>
                            </div>
                        </div>
                    {/if}

                    <ul class="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
                        {#each displayedBoxes as box (box.box_id)}
                            <li
                                class="card-surface min-w-0 space-y-3 border-l-4 {box.polarization
                                    ? 'border-l-positive'
                                    : 'border-l-negative'}"
                            >
                                <div class="flex flex-wrap items-start justify-between gap-2">
                                    <div class="min-w-0 flex-1">
                                        <TypeChip
                                            type={isKnownType(box.type) ? box.type : null}
                                            digest={box.type?.id}
                                        />
                                    </div>
                                    <div class="flex flex-wrap items-center gap-1.5">
                                        <PolarityBadge positive={box.polarization} />
                                        <LockBadge locked={box.is_locked} />
                                    </div>
                                </div>

                                <dl class="space-y-2 text-sm">
                                    <div class="space-y-0.5">
                                        <dt class="text-xs text-muted-foreground">About</dt>
                                        <dd>
                                            <PointerText
                                                value={box.object_pointer}
                                                selfId={reputationProof.token_id}
                                                proofs={knownProofs}
                                                on:openProof={(e) => openProof(e.detail)}
                                            />
                                        </dd>
                                    </div>
                                    <div class="space-y-0.5">
                                        <dt class="text-xs text-muted-foreground">Content</dt>
                                        <dd>
                                            <ContentView
                                                content={box.content}
                                                mode={box.content_mode}
                                                digest={box.content_digest ?? undefined}
                                            />
                                        </dd>
                                    </div>
                                    <div class="space-y-0.5">
                                        <dt class="text-xs text-muted-foreground">Supply</dt>
                                        <dd class="tabular-nums">{box.token_amount}</dd>
                                    </div>
                                </dl>

                                {#if confirmDeleteId === box.box_id}
                                    <div
                                        class="flex flex-wrap items-center gap-2 border-t border-border pt-3"
                                        role="alert"
                                    >
                                        <span class="text-sm font-medium">Delete this box?</span>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            class="border-negative/40 text-negative-text"
                                            disabled={isLoading}
                                            on:click={() => handleDeleteBox(box)}>Yes, delete</Button
                                        >
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            on:click={() => (confirmDeleteId = null)}>No</Button
                                        >
                                    </div>
                                {:else}
                                    <div class="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                                        {#if mainBox?.box_id === box.box_id}
                                            <span
                                                class="badge border-primary/40 bg-primary/10 text-amber-text"
                                                title={showDidacticInfo
                                                    ? "The main box holds your reserve of supply. Deleting other boxes returns their supply to it."
                                                    : ""}
                                            >
                                                <Star class="h-3 w-3" aria-hidden="true" /> Main box
                                            </span>
                                        {/if}
                                        <span class="flex-1"></span>
                                        {#if effectiveAllowSetMain && box.object_pointer === reputationProof?.token_id && mainBox?.box_id !== box.box_id}
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label="Set as main box"
                                                title="Set as main box"
                                                on:click={() => (selectedMainBoxId = box.box_id)}
                                            >
                                                <Star class="h-4 w-4" aria-hidden="true" />
                                            </Button>
                                        {/if}
                                        {#if effectiveAllowEdit}
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label="Update this box"
                                                title={box.is_locked
                                                    ? "Locked: the owner cannot unlock, change mode or flip polarity"
                                                    : "Update"}
                                                disabled={box.is_locked}
                                                on:click={() => openUpdateBox(box)}
                                            >
                                                <Pencil class="h-4 w-4" aria-hidden="true" />
                                            </Button>
                                        {/if}
                                        {#if effectiveAllowDelete}
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                class="text-negative-text"
                                                aria-label="Delete this box"
                                                title={box.is_locked
                                                    ? "Locked: the owner cannot unlock, change mode or flip polarity"
                                                    : "Delete"}
                                                disabled={box.is_locked}
                                                on:click={() => (confirmDeleteId = box.box_id)}
                                            >
                                                <Trash2 class="h-4 w-4" aria-hidden="true" />
                                            </Button>
                                        {/if}
                                    </div>
                                    {#if box.is_locked && (effectiveAllowEdit || effectiveAllowDelete)}
                                        <p class="help-text !text-xs">
                                            Locked: the owner cannot unlock, change mode or flip polarity.
                                        </p>
                                    {/if}
                                {/if}
                            </li>
                            {#if showUpdateBox === box}
                                <li class="md:col-span-2">
                                    <form
                                        class="card-surface space-y-4 border-primary/50"
                                        on:submit|preventDefault={() => handleUpdateBox(box)}
                                    >
                                        <div class="space-y-1">
                                            <h3 class="text-base font-semibold">Update box</h3>
                                            <div class="flex flex-wrap items-center gap-2">
                                                <TypeChip
                                                    type={isKnownType(box.type) ? box.type : null}
                                                    digest={box.type?.id}
                                                    compact
                                                />
                                                <PolarityBadge positive={box.polarization} />
                                            </div>
                                            <p class="help-text">
                                                The type and polarity of this box stay the same.
                                            </p>
                                        </div>
                                        <div class="space-y-1.5">
                                            <label for="edit-amount" class="field-label"
                                                >Supply (max {editingMaxAmount})</label
                                            >
                                            <input
                                                id="edit-amount"
                                                class={fieldCls}
                                                type="number"
                                                bind:value={editingAmount}
                                                min="1"
                                                max={editingMaxAmount}
                                                aria-describedby="edit-amount-help"
                                            />
                                            <p id="edit-amount-help" class="help-text">
                                                Taken from or returned to your main box.
                                            </p>
                                            {#if editingAmount > editingMaxAmount}
                                                <p class="text-sm text-negative-text" role="alert">
                                                    Amount exceeds the available supply in the main box.
                                                </p>
                                            {/if}
                                        </div>
                                        <div class="space-y-2">
                                            <label
                                                for={editorMode === "json"
                                                    ? "edit-content-json"
                                                    : "edit-content"}
                                                class="field-label">Content</label
                                            >
                                            <div class="flex flex-wrap gap-2" role="group" aria-label="Content editor mode">
                                                {#each editorModes as [mode, label]}
                                                    <button
                                                        type="button"
                                                        class="{pill} {editorMode === mode ? pillOn : pillOff}"
                                                        aria-pressed={editorMode === mode}
                                                        on:click={() => setEditorMode(mode)}
                                                        >{label}</button
                                                    >
                                                {/each}
                                            </div>

                                            {#if editorMode === "text"}
                                                <textarea
                                                    id="edit-content"
                                                    class="{fieldCls} !h-auto min-h-28"
                                                    bind:value={editingContent}
                                                    placeholder="Enter text content…"
                                                ></textarea>
                                            {:else if editorMode === "kv"}
                                                <div class="space-y-2" id="edit-content">
                                                    {#each kvPairs as pair, i}
                                                        <div class="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                                                            <input
                                                                type="text"
                                                                class={fieldCls}
                                                                bind:value={pair.key}
                                                                placeholder="Key"
                                                                aria-label="Key {i + 1}"
                                                            />
                                                            <input
                                                                type="text"
                                                                class={fieldCls}
                                                                bind:value={pair.value}
                                                                placeholder="Value"
                                                                aria-label="Value {i + 1}"
                                                            />
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                aria-label="Remove pair {i + 1}"
                                                                on:click={() => removeKVPair(i)}
                                                            >
                                                                <X class="h-4 w-4" aria-hidden="true" />
                                                            </Button>
                                                        </div>
                                                    {/each}
                                                    <Button variant="outline" size="sm" on:click={addKVPair}>
                                                        <Plus class="mr-1.5 h-4 w-4" aria-hidden="true" />
                                                        Add pair
                                                    </Button>
                                                </div>
                                            {:else if editorMode === "json"}
                                                <textarea
                                                    id="edit-content-json"
                                                    class="{fieldCls} !h-auto min-h-28 font-mono"
                                                    spellcheck="false"
                                                    bind:value={editingContent}
                                                    placeholder="Enter JSON content…"
                                                ></textarea>
                                            {/if}
                                        </div>
                                        <div class="flex flex-wrap items-center gap-2">
                                            <Button type="submit" disabled={isLoading}>
                                                {#if isLoading}
                                                    <LoaderCircle class="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                                                {/if}
                                                Update box
                                            </Button>
                                            <Button variant="ghost" on:click={() => (showUpdateBox = null)}>
                                                Cancel
                                            </Button>
                                        </div>
                                    </form>
                                </li>
                            {/if}
                        {/each}
                    </ul>
                    {#if displayedBoxes.length === 0}
                        <EmptyState
                            title={hasActiveFilters
                                ? "No boxes match these filters"
                                : "No reputation boxes"}
                            description={hasActiveFilters
                                ? "Try another type or remove a filter."
                                : "This proof has no boxes yet."}
                        >
                            <svelte:fragment slot="actions">
                                {#if hasActiveFilters}
                                    <Button variant="outline" size="sm" on:click={clearFilters}>
                                        Clear filters
                                    </Button>
                                {/if}
                            </svelte:fragment>
                        </EmptyState>
                    {/if}
                    {#if hasMoreBoxes}
                        <div class="flex flex-wrap items-center gap-3">
                            <p class="help-text">
                                Showing {maxBoxesVisible} of {filteredBoxes.length} boxes.
                            </p>
                            <Button variant="outline" size="sm" on:click={() => (showAllBoxes = true)}>
                                Show all
                            </Button>
                        </div>
                    {/if}
                </section>
            {/if}
        {/if}
    {/if}
</div>

<style>
    .profile-container {
        color: var(--rp-text-primary);
        background-color: var(--rp-bg-page);
        font-family: "Inter", sans-serif;
    }
    .profile-container details > summary::-webkit-details-marker {
        display: none;
    }
</style>
