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

    let openInfoTooltip: string | null = null;

    function toggleInfoTooltip(id: string) {
        openInfoTooltip = openInfoTooltip === id ? null : id;
    }

    function closeInfoTooltip(id?: string) {
        if (!id || openInfoTooltip === id) {
            openInfoTooltip = null;
        }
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
    const ALL_TYPES = "All";
    let selectedType: string = ALL_TYPES;
    let showOnlySelf = false;
    let lockedFilter: "all" | "locked" | "unlocked" = "all";
    let uniqueTypes: string[] = [];

    $: if (reputationProof) {
        const types = new Set<string>();
        reputationProof.current_boxes.forEach((box) => {
            if (box.type && box.type.name) {
                types.add(box.type.name);
            } else {
                types.add("Unknown");
            }
        });
        uniqueTypes = Array.from(types).sort();
    }

    const OTHERS_TYPE = "Others";
    $: displayedTypes = visibleTokenTypes
        ? uniqueTypes.filter((t) => visibleTokenTypes.includes(t))
        : uniqueTypes;

    $: hasOthers = visibleTokenTypes
        ? uniqueTypes.some((t) => !visibleTokenTypes.includes(t))
        : false;

    $: filteredBoxes =
        reputationProof?.current_boxes.filter((box) => {
            const typeName = box.type?.name || "Unknown";
            const matchesType =
                selectedType === ALL_TYPES ||
                (selectedType === OTHERS_TYPE &&
                    visibleTokenTypes &&
                    !visibleTokenTypes.includes(typeName)) ||
                typeName === selectedType;
            const matchesSelf =
                !showOnlySelf ||
                box.object_pointer === reputationProof?.token_id;
            const matchesLocked =
                lockedFilter === "all" ||
                (lockedFilter === "locked" && box.is_locked) ||
                (lockedFilter === "unlocked" && !box.is_locked);
            return matchesType && matchesSelf && matchesLocked;
        }) ?? [];

    // --- MaxBoxesVisible Logic ---
    $: displayedBoxes = maxBoxesVisible
        ? filteredBoxes.slice(0, maxBoxesVisible)
        : filteredBoxes;

    $: hasMoreBoxes = maxBoxesVisible && filteredBoxes.length > maxBoxesVisible;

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

<div class="profile-container" class:compact style={cssVars}>
    <div class="hero-section">
        <h2 class="project-title">{title}</h2>
        {#if reputationProof}
            <div class="profile-score-display">
                <span class="score-label">Global Reputation Score</span>
                <span class="score-value">
                    {(profileScore / 1000000000).toFixed(4)}
                    <span class="unit">Σ</span>
                </span>
            </div>
            <p class="subtitle">
                {subtitle || "Manage your reputation and view your sacrifices."}
                {#if showDidacticInfo}
                    <span
                        class="info-tooltip-wrap info-tooltip-wrap-inline info-tooltip-wrap-top"
                        use:clickOutside={() =>
                            closeInfoTooltip("profile-terminology")}
                    >
                        <button
                            type="button"
                            class="info-tooltip terminology-tip"
                            aria-label="About reputation profile terminology"
                            aria-expanded={openInfoTooltip ===
                                "profile-terminology"}
                            on:click|stopPropagation={() =>
                                toggleInfoTooltip("profile-terminology")}
                        >
                            <i class="fas fa-info-circle"></i>
                        </button>
                        {#if openInfoTooltip === "profile-terminology"}
                            <div class="info-tooltip-bubble" role="tooltip">
                                Every Reputation Profile is technically a
                                Reputation Proof. A Profile is a Proof used for
                                identity.
                            </div>
                        {/if}
                    </span>
                {/if}
            </p>
        {:else}
            <p class="subtitle">
                {subtitle ||
                    (connected
                        ? "Create your profile to start building reputation."
                        : "Connect and create your profile to start building reputation.")}
            </p>
        {/if}
    </div>

    {#if !connected}
        <div class="info-card center-text">
            <p>Please connect your wallet to view or create your profile.</p>
        </div>
    {:else}
        {#if showProfileSwitcher && reputationProof}
            <!-- Compactable Profile Switcher -->
            <div
                class="profile-switcher-v2"
                class:expanded={isSwitcherExpanded}
            >
                <div class="switcher-main-row">
                    <button
                        class="current-profile-info"
                        on:click={toggleSwitcher}
                    >
                        <div class="profile-avatar">
                            <i class="fas fa-user-shield"></i>
                        </div>
                        <div class="profile-meta">
                            <div class="profile-types-container">
                                {#if reputationProof?.types && reputationProof.types.length > 0}
                                    {#each reputationProof.types as type}
                                        <span class="profile-type-badge"
                                            >{type.name}</span
                                        >
                                    {/each}
                                {:else}
                                    <span class="profile-type-badge"
                                        >Reputation Proof</span
                                    >
                                {/if}
                            </div>
                            <span class="profile-id-main"
                                >{reputationProof?.token_id.substring(
                                    0,
                                    12,
                                )}...</span
                            >
                        </div>
                        <i class="fas fa-chevron-down chevron-icon"></i>
                    </button>

                    {#if effectiveAllowCreate}
                        <button
                            class="create-profile-btn-v2"
                            on:click={handleCreateProfile}
                            disabled={isLoading}
                            title="Create New Reputation Proof"
                        >
                            <i class="fas fa-plus"></i>
                        </button>
                    {/if}
                </div>

                {#if isSwitcherExpanded}
                    <div class="profiles-dropdown">
                        <div class="dropdown-header">
                            Select a Profile / Proof
                        </div>
                        <div class="dropdown-list">
                            {#each userProfiles as profile}
                                <button
                                    class="dropdown-item"
                                    class:active={reputationProof?.token_id ===
                                        profile.token_id}
                                    on:click={() => switchProfile(profile)}
                                >
                                    <div class="item-icon">
                                        <i class="fas fa-id-card"></i>
                                    </div>
                                    <div class="item-content">
                                        <div class="item-top">
                                            <div class="item-types">
                                                {#if profile.types && profile.types.length > 0}
                                                    {#each profile.types as type}
                                                        <span class="item-type"
                                                            >{type.name}</span
                                                        >
                                                    {/each}
                                                {:else}
                                                    <span class="item-type"
                                                        >Proof</span
                                                    >
                                                {/if}
                                            </div>
                                            <span class="item-id"
                                                >{profile.token_id.substring(
                                                    0,
                                                    8,
                                                )}...</span
                                            >
                                        </div>
                                        <div class="item-bottom">
                                            <span class="item-erg">
                                                {(
                                                    Number(
                                                        profile.current_boxes.reduce(
                                                            (acc, b) =>
                                                                acc +
                                                                BigInt(
                                                                    b.box.value,
                                                                ),
                                                            BigInt(0),
                                                        ),
                                                    ) / 1000000000
                                                ).toFixed(4)} ERG Burned
                                            </span>
                                        </div>
                                    </div>
                                    {#if reputationProof?.token_id === profile.token_id}
                                        <i class="fas fa-check check-icon"></i>
                                    {/if}
                                </button>
                            {/each}
                        </div>
                    </div>
                {/if}
            </div>
        {/if}

        {#if isLoading && !reputationProof}
            <div class="loading-spinner">Loading profile...</div>
        {:else if !reputationProof}
            <div class="no-profile">
                <div class="info-card center-text">
                    <h3>No Profile Found</h3>
                    <p>You don't have a reputation profile yet.</p>
                    <button
                        class="primary-button"
                        on:click={handleCreateProfile}
                        disabled={isLoading}
                    >
                        Create Profile
                    </button>
                </div>
            </div>
        {:else}
            {#if showSacrificedAssets}
                <!-- Sacrificed Assets Section -->
                <section class="sacrificed-assets">
                    <div class="section-title-row">
                        <div class="icon-circle">
                            <i class="fas fa-fire"></i>
                        </div>
                        <h3>Sacrificed Assets</h3>
                        {#if showDidacticInfo}
                            <span
                                class="info-tooltip-wrap"
                                use:clickOutside={() =>
                                    closeInfoTooltip("sacrificed-assets")}
                            >
                                <button
                                    type="button"
                                    class="info-tooltip"
                                    aria-label="About sacrificed assets"
                                    aria-expanded={openInfoTooltip ===
                                        "sacrificed-assets"}
                                    on:click|stopPropagation={() =>
                                        toggleInfoTooltip("sacrificed-assets")}
                                >
                                    <i class="fas fa-question-circle"></i>
                                </button>
                                {#if openInfoTooltip === "sacrificed-assets"}
                                    <div
                                        class="info-tooltip-bubble"
                                        role="tooltip"
                                    >
                                        Sacrificed assets (burned ERG and
                                        tokens) demonstrate your commitment and
                                        responsibility. By locking value into
                                        your reputation boxes, you provide a
                                        tangible backing for your decentralized
                                        identity. These assets are permanent and
                                        can never be withdrawn (except for
                                        storage rent/demurrage).
                                    </div>
                                {/if}
                            </span>
                        {/if}
                        {#if effectiveAllowSacrifice}
                            <button
                                class="sacrifice-toggle-btn"
                                on:click={() =>
                                    (showSacrificeForm = !showSacrificeForm)}
                            >
                                <i class="fas fa-plus"></i> Sacrifice More
                            </button>
                        {/if}
                    </div>

                    {#if showSacrificeForm}
                        <div class="sacrifice-form info-card">
                            <h4>Sacrifice Assets</h4>
                            <p class="small-text">
                                Add ERG or tokens to your main reputation box.
                                This action is irreversible and demonstrates
                                your commitment.
                            </p>

                            <div class="form-group">
                                <label for="sacrifice-erg">Extra ERG</label>
                                <input
                                    id="sacrifice-erg"
                                    type="number"
                                    step="0.000000001"
                                    bind:value={sacrificeERG}
                                    placeholder="0.000000000"
                                />
                            </div>

                            <div class="form-group">
                                <div class="field-label">Tokens to Sacrifice</div>
                                <div class="selected-tokens-list">
                                    {#each sacrificeTokens as token}
                                        <div class="selected-token-item">
                                            <div class="token-info-mini">
                                                <span
                                                    class="token-name"
                                                    title={token.tokenId}
                                                    >{token.name}</span
                                                >
                                                <span class="token-max"
                                                    >(Max: {token.maxAmount})</span
                                                >
                                            </div>
                                            <input
                                                type="number"
                                                bind:value={token.amount}
                                                max={token.maxAmount}
                                                placeholder="Amount"
                                            />
                                            <button
                                                class="remove-token-btn"
                                                on:click={() =>
                                                    removeTokenFromSacrifice(
                                                        token.tokenId,
                                                    )}
                                            >
                                                <i class="fas fa-times"></i>
                                            </button>
                                        </div>
                                    {/each}
                                </div>

                                <div
                                    class="token-selector-container"
                                    use:clickOutside={() =>
                                        (showTokenSelector = false)}
                                >
                                    <button
                                        class="add-token-trigger"
                                        on:click|stopPropagation={() =>
                                            (showTokenSelector =
                                                !showTokenSelector)}
                                    >
                                        <i class="fas fa-plus-circle"></i> Add Token
                                        from Wallet
                                    </button>

                                    {#if showTokenSelector}
                                        <div class="token-dropdown">
                                            {#if walletTokens.length === 0}
                                                <p class="dropdown-empty">
                                                    No tokens found in wallet.
                                                </p>
                                            {:else}
                                                {#each walletTokens as token}
                                                    <button
                                                        class="dropdown-option"
                                                        on:click={() =>
                                                            addTokenToSacrifice(
                                                                token,
                                                            )}
                                                        disabled={sacrificeTokens.some(
                                                            (t) =>
                                                                t.tokenId ===
                                                                token.tokenId,
                                                        )}
                                                    >
                                                        <span class="opt-name"
                                                            >{token.name}</span
                                                        >
                                                        <span class="opt-amount"
                                                            >{token.amount}</span
                                                        >
                                                    </button>
                                                {/each}
                                            {/if}
                                        </div>
                                    {/if}
                                </div>
                            </div>

                            <div class="form-actions">
                                <button
                                    class="primary-button"
                                    on:click={handleSacrifice}
                                    disabled={isLoading}
                                >
                                    Confirm Sacrifice
                                </button>
                                <button
                                    class="secondary-button"
                                    on:click={() => (showSacrificeForm = false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    {/if}

                    <div class="assets-grid">
                        <!-- ERG Card -->
                        <div class="asset-card color-gradient">
                            <div class="liquid-fire-container">
                                <div class="wave-box"></div>
                                <div class="wave-box"></div>
                                <div class="wave-box"></div>
                            </div>
                            <div class="card-content">
                                <div class="badge-row">
                                    <span class="badge color">Burned</span>
                                </div>
                                <div class="asset-info">
                                    <p class="asset-label">Native Currency</p>
                                    <p class="asset-amount">
                                        {burnedERG}
                                        <span class="unit">ERG</span>
                                    </p>
                                </div>
                            </div>
                        </div>

                        <!-- Token Cards -->
                        {#each burnedTokens as token}
                            <div class="asset-card dark-card">
                                <div class="liquid-fire-container">
                                    <div class="wave-box"></div>
                                    <div class="wave-box"></div>
                                    <div class="wave-box"></div>
                                </div>
                                <div class="card-content">
                                    <div class="badge-row">
                                        <span class="badge">Burned</span>
                                    </div>
                                    <div class="asset-info">
                                        <p
                                            class="asset-label"
                                            title={token.tokenId}
                                        >
                                            {token.name}
                                        </p>
                                        <p class="asset-amount">
                                            {token.amount}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        {/each}
                    </div>
                </section>
            {/if}

            {#if showTechnicalDetails}
                <div class="divider"></div>

                <!-- Technical Details -->
                <div class="technical-details">
                    <div class="token-id-display">
                        <span class="label">Profile Token ID</span>
                        <div class="value mono">{reputationProof.token_id}</div>
                    </div>
                </div>
            {/if}
            {#if showRefreshButton}
                <button
                    class="secondary-button refresh-btn"
                    on:click={refreshProfile}
                    disabled={isLoading}
                >
                    <i class="fas fa-sync"></i> Refresh
                </button>
            {/if}

            {#if successMessage}
                <div class="feedback success">{successMessage}</div>
            {/if}
            {#if errorMessage}
                <div class="feedback error">{errorMessage}</div>
            {/if}

            {#if showTabs}
                <div class="main-tabs-container">
                    <button
                        class="main-tab-btn"
                        class:active={activeMainTab === "received"}
                        on:click={() => (activeMainTab = "received")}
                    >
                        <i class="fas fa-comments"></i> Opinions Received
                        <span class="tab-count">{receivedOpinions.length}</span>
                    </button>
                    <button
                        class="main-tab-btn"
                        class:active={activeMainTab === "boxes"}
                        on:click={() => (activeMainTab = "boxes")}
                    >
                        <i class="fas fa-box-open"></i> Reputation Boxes
                        <span class="tab-count"
                            >{reputationProof.current_boxes.length}</span
                        >
                    </button>
                </div>
            {/if}

            {#if activeMainTab === "received" && showReceivedOpinions}
                <!-- Received Opinions Section -->
                <section class="received-opinions-section">
                    <div class="section-title-row">
                        <h3>Opinions Received</h3>
                        {#if showDidacticInfo}
                            <span
                                class="info-tooltip-wrap"
                                use:clickOutside={() =>
                                    closeInfoTooltip("received-opinions")}
                            >
                                <button
                                    type="button"
                                    class="info-tooltip"
                                    aria-label="About received opinions"
                                    aria-expanded={openInfoTooltip ===
                                        "received-opinions"}
                                    on:click|stopPropagation={() =>
                                        toggleInfoTooltip("received-opinions")}
                                >
                                    <i class="fas fa-question-circle"></i>
                                </button>
                                {#if openInfoTooltip === "received-opinions"}
                                    <div
                                        class="info-tooltip-bubble"
                                        role="tooltip"
                                    >
                                        These are opinions issued by other
                                        profiles about this profile. They
                                        represent what the community says about
                                        this identity.
                                    </div>
                                {/if}
                            </span>
                        {/if}
                    </div>

                    {#if isFetchingOpinions}
                        <div class="loading-spinner">Fetching opinions...</div>
                    {:else if receivedOpinions.length === 0}
                        <div class="info-card center-text">
                            <p>No opinions received yet.</p>
                        </div>
                    {:else}
                        <div class="boxes-grid">
                            {#each receivedOpinions as box (box.box_id)}
                                <div
                                    class="box-card"
                                    class:positive={box.polarization}
                                    class:negative={!box.polarization}
                                >
                                    <div class="box-header">
                                        <span class="box-type"
                                            >{box.type?.name ||
                                                "Unknown"}</span
                                        >
                                        <span class="polarization-icon">
                                            {#if box.polarization}
                                                <i class="fas fa-check-circle"
                                                ></i>
                                            {:else}
                                                <i class="fas fa-times-circle"
                                                ></i>
                                            {/if}
                                        </span>
                                    </div>

                                    <div class="box-body">
                                        <div class="info-row">
                                            <span class="label">From:</span>
                                            <span class="value mono small">
                                                {box.token_id.substring(
                                                    0,
                                                    12,
                                                )}...
                                                <span class="issuer-rep"
                                                    >({(
                                                        (issuerReputations.get(
                                                            box.token_id,
                                                        ) || 0) / 1000000000
                                                    ).toFixed(2)} Σ)</span
                                                >
                                            </span>
                                        </div>
                                        <div class="info-row">
                                            <span class="label">Content:</span>
                                            <span class="value content-text">
                                                {typeof box.content === "object"
                                                    ? JSON.stringify(
                                                          box.content,
                                                      )
                                                    : box.content ||
                                                      "No content"}
                                            </span>
                                        </div>
                                        <div class="info-row">
                                            <span class="label">Amount:</span>
                                            <span class="value"
                                                >{box.token_amount}</span
                                            >
                                        </div>
                                    </div>
                                </div>
                            {/each}
                        </div>
                    {/if}
                </section>
            {/if}

            {#if activeMainTab === "boxes" && showBoxesSection}
                <!-- Boxes Section -->
                <section class="boxes-section">
                    <div class="section-title-row">
                        <h3>Reputation Boxes</h3>
                        {#if showDidacticInfo}
                            <span
                                class="info-tooltip-wrap"
                                use:clickOutside={() =>
                                    closeInfoTooltip("reputation-boxes")}
                            >
                                <button
                                    type="button"
                                    class="info-tooltip"
                                    aria-label="About reputation boxes"
                                    aria-expanded={openInfoTooltip ===
                                        "reputation-boxes"}
                                    on:click|stopPropagation={() =>
                                        toggleInfoTooltip("reputation-boxes")}
                                >
                                    <i class="fas fa-question-circle"></i>
                                </button>
                                {#if openInfoTooltip === "reputation-boxes"}
                                    <div
                                        class="info-tooltip-bubble"
                                        role="tooltip"
                                    >
                                        Reputation is modular. Each box
                                        represents a specific piece of
                                        information, an opinion, or a claim,
                                        linked to a specific Type standard.
                                    </div>
                                {/if}
                            </span>
                        {/if}
                    </div>

                    {#if showFilters}
                        <!-- Filter Menu -->
                        <div class="filter-container">
                            <div class="filter-menu">
                                <button
                                    class="filter-badge"
                                    class:active={selectedType === ALL_TYPES}
                                    on:click={() => (selectedType = ALL_TYPES)}
                                >
                                    All
                                </button>
                                {#each displayedTypes as type}
                                    <button
                                        class="filter-badge"
                                        class:active={selectedType === type}
                                        on:click={() => (selectedType = type)}
                                    >
                                        {type}
                                    </button>
                                {/each}
                                {#if hasOthers}
                                    <button
                                        class="filter-badge"
                                        class:active={selectedType ===
                                            OTHERS_TYPE}
                                        on:click={() =>
                                            (selectedType = OTHERS_TYPE)}
                                    >
                                        {OTHERS_TYPE}
                                    </button>
                                {/if}
                            </div>

                            <div class="secondary-filters-column">
                                <div class="secondary-filters">
                                    <div class="filter-group-with-info">
                                        <button
                                            class="filter-badge self-filter"
                                            class:active={showOnlySelf}
                                            on:click={() =>
                                                (showOnlySelf = !showOnlySelf)}
                                        >
                                            <i class="fas fa-fingerprint"></i> SELF
                                            Only
                                        </button>
                                        {#if showDidacticInfo}
                                            <span
                                                class="info-tooltip-wrap"
                                                use:clickOutside={() =>
                                                    closeInfoTooltip(
                                                        "self-boxes",
                                                    )}
                                            >
                                                <button
                                                    type="button"
                                                    class="info-tooltip"
                                                    aria-label="About SELF boxes"
                                                    aria-expanded={openInfoTooltip ===
                                                        "self-boxes"}
                                                    on:click|stopPropagation={() =>
                                                        toggleInfoTooltip(
                                                            "self-boxes",
                                                        )}
                                                >
                                                    <i
                                                        class="fas fa-question-circle"
                                                    ></i>
                                                </button>
                                                {#if openInfoTooltip ===
                                                    "self-boxes"}
                                                    <div
                                                        class="info-tooltip-bubble"
                                                        role="tooltip"
                                                    >
                                                        SELF boxes are reputation
                                                        boxes that point back to
                                                        your own profile. They
                                                        represent your core
                                                        reputation and serve as
                                                        containers for your
                                                        reputation tokens,
                                                        allowing you to issue
                                                        new reputation boxes by
                                                        distributing tokens from
                                                        them. When you delete
                                                        other boxes, their
                                                        tokens are merged into
                                                        your selected Main SELF
                                                        box.
                                                    </div>
                                                {/if}
                                            </span>
                                        {/if}
                                    </div>
                                </div>

                                <div class="secondary-filters">
                                    <div class="filter-group-with-info">
                                        <div class="locked-filter-group">
                                            <button
                                                class="filter-badge"
                                                class:active={lockedFilter ===
                                                    "locked"}
                                                on:click={() =>
                                                    toggleLockedFilter(
                                                        "locked",
                                                    )}
                                            >
                                                <i class="fas fa-lock"></i> Locked
                                            </button>
                                            <button
                                                class="filter-badge"
                                                class:active={lockedFilter ===
                                                    "unlocked"}
                                                on:click={() =>
                                                    toggleLockedFilter(
                                                        "unlocked",
                                                    )}
                                            >
                                                <i class="fas fa-lock-open"></i>
                                                Unlocked
                                            </button>
                                        </div>
                                        {#if showDidacticInfo}
                                            <span
                                                class="info-tooltip-wrap"
                                                use:clickOutside={() =>
                                                    closeInfoTooltip(
                                                        "locked-boxes",
                                                    )}
                                            >
                                                <button
                                                    type="button"
                                                    class="info-tooltip"
                                                    aria-label="About locked and unlocked boxes"
                                                    aria-expanded={openInfoTooltip ===
                                                        "locked-boxes"}
                                                    on:click|stopPropagation={() =>
                                                        toggleInfoTooltip(
                                                            "locked-boxes",
                                                        )}
                                                >
                                                    <i
                                                        class="fas fa-question-circle"
                                                    ></i>
                                                </button>
                                                {#if openInfoTooltip ===
                                                    "locked-boxes"}
                                                    <div
                                                        class="info-tooltip-bubble"
                                                        role="tooltip"
                                                    >
                                                        Locked boxes are those
                                                        that cannot be modified
                                                        or deleted, often used
                                                        as a guarantee.
                                                        Unlocked boxes can be
                                                        updated or deleted, but
                                                        tokens (reputation and
                                                        sacrificed assets) can
                                                        only be moved to other
                                                        boxes within the same
                                                        profile. They can never
                                                        leave the reputation
                                                        proof system.
                                                    </div>
                                                {/if}
                                            </span>
                                        {/if}
                                    </div>
                                </div>
                            </div>
                        </div>
                    {/if}

                    <div class="boxes-grid">
                        {#each displayedBoxes as box (box.box_id)}
                            <div
                                class="box-card"
                                class:positive={box.polarization}
                                class:negative={!box.polarization}
                            >
                                <div class="box-header">
                                    <span class="box-type"
                                        >{box.type?.name || "Unknown"}</span
                                    >
                                    <span class="polarization-icon">
                                        {#if box.polarization}
                                            <i class="fas fa-check-circle"></i>
                                        {:else}
                                            <i class="fas fa-times-circle"></i>
                                        {/if}
                                    </span>
                                </div>

                                <div class="box-body">
                                    <div class="info-row">
                                        <span class="label">Pointer:</span>
                                        <span class="value mono small">
                                            {box.object_pointer ===
                                            reputationProof.token_id
                                                ? "SELF"
                                                : box.object_pointer.substring(
                                                      0,
                                                      12,
                                                  ) + "..."}
                                        </span>
                                    </div>
                                    <div class="info-row">
                                        <span class="label">Content:</span>
                                        <span class="value content-text">
                                            {typeof box.content === "object"
                                                ? JSON.stringify(box.content)
                                                : box.content || "No content"}
                                        </span>
                                    </div>
                                    <div class="info-row">
                                        <span class="label">Amount:</span>
                                        <span class="value"
                                            >{box.token_amount}</span
                                        >
                                    </div>
                                </div>

                                <div class="box-actions">
                                    {#if mainBox?.box_id === box.box_id}
                                        <span
                                            class="main-action-label"
                                            title={showDidacticInfo
                                                ? "The Main Box is your primary container for reputation tokens. When you delete other boxes, their tokens are merged here."
                                                : ""}
                                        >
                                            <i class="fas fa-star"></i> Main
                                        </span>
                                    {/if}
                                    {#if effectiveAllowSetMain && box.object_pointer === reputationProof?.token_id && mainBox?.box_id !== box.box_id}
                                        <button
                                            class="icon-button main-selector"
                                            title="Set as Main"
                                            on:click={() =>
                                                (selectedMainBoxId =
                                                    box.box_id)}
                                        >
                                            <i class="fas fa-star"></i>
                                        </button>
                                    {/if}
                                    {#if !box.is_locked}
                                        {#if effectiveAllowEdit}
                                            <button
                                                class="icon-button"
                                                title="Update"
                                                on:click={() =>
                                                    openUpdateBox(box)}
                                            >
                                                <i class="fas fa-edit"></i>
                                            </button>
                                        {/if}
                                        {#if effectiveAllowDelete}
                                            <button
                                                class="icon-button delete"
                                                title="Delete"
                                                on:click={() =>
                                                    handleDeleteBox(box)}
                                            >
                                                <i class="fas fa-trash"></i>
                                            </button>
                                        {/if}
                                    {:else}
                                        <span class="locked-badge">
                                            <i class="fas fa-lock"></i> Locked
                                        </span>
                                    {/if}
                                </div>
                            </div>
                            {#if showUpdateBox === box}
                                <div class="form-card edit-overlay">
                                    <h3>Update Box</h3>
                                    <div class="form-group">
                                        <label for="edit-amount"
                                            >Amount (Max: {editingMaxAmount})</label
                                        >
                                        <input
                                            id="edit-amount"
                                            type="number"
                                            bind:value={editingAmount}
                                            min="1"
                                            max={editingMaxAmount}
                                        />
                                        {#if editingAmount > editingMaxAmount}
                                            <p class="warning-text">
                                                Amount exceeds available balance
                                                in main box.
                                            </p>
                                        {/if}
                                    </div>
                                    <div class="form-group">
                                        <label for="edit-content">Content</label
                                        >
                                        <div class="editor-toggle">
                                            <button
                                                class="toggle-btn"
                                                class:active={editorMode ===
                                                    "text"}
                                                on:click={() =>
                                                    setEditorMode("text")}
                                                >Text</button
                                            >
                                            <button
                                                class="toggle-btn"
                                                class:active={editorMode ===
                                                    "kv"}
                                                on:click={() =>
                                                    setEditorMode("kv")}
                                                >Key-Value</button
                                            >
                                            <button
                                                class="toggle-btn"
                                                class:active={editorMode ===
                                                    "json"}
                                                on:click={() =>
                                                    setEditorMode("json")}
                                                >Advanced JSON</button
                                            >
                                        </div>

                                        {#if editorMode === "text"}
                                            <textarea
                                                id="edit-content"
                                                bind:value={editingContent}
                                                placeholder="Enter text content..."
                                            ></textarea>
                                        {:else if editorMode === "kv"}
                                            <div class="kv-editor">
                                                {#each kvPairs as pair, i}
                                                    <div class="kv-row">
                                                        <input
                                                            type="text"
                                                            bind:value={
                                                                pair.key
                                                            }
                                                            placeholder="Key"
                                                        />
                                                        <input
                                                            type="text"
                                                            bind:value={
                                                                pair.value
                                                            }
                                                            placeholder="Value"
                                                        />
                                                        <button
                                                            class="remove-kv"
                                                            on:click={() =>
                                                                removeKVPair(i)}
                                                        >
                                                            <i
                                                                class="fas fa-times"
                                                            ></i>
                                                        </button>
                                                    </div>
                                                {/each}
                                                <button
                                                    class="add-kv-btn"
                                                    on:click={addKVPair}
                                                >
                                                    <i class="fas fa-plus"></i> Add
                                                    Pair
                                                </button>
                                            </div>
                                        {:else if editorMode === "json"}
                                            <textarea
                                                id="edit-content-json"
                                                class="mono"
                                                bind:value={editingContent}
                                                placeholder="Enter JSON content..."
                                            ></textarea>
                                        {/if}
                                    </div>
                                    <div class="form-actions">
                                        <button
                                            class="cancel-button"
                                            on:click={() =>
                                                (showUpdateBox = null)}
                                            >Cancel</button
                                        >
                                        <button
                                            class="primary-button"
                                            on:click={() =>
                                                handleUpdateBox(box)}
                                            disabled={isLoading}>Update</button
                                        >
                                    </div>
                                </div>
                            {/if}
                        {/each}
                    </div>
                    {#if displayedBoxes.length === 0}
                        <p class="no-results">No boxes found for this type.</p>
                    {/if}
                    {#if hasMoreBoxes}
                        <p class="more-boxes-hint">
                            Showing {maxBoxesVisible} of {filteredBoxes.length} boxes.
                        </p>
                    {/if}
                </section>
            {/if}
        {/if}
    {/if}
</div>

<style>
    /* --- Base Layout --- */
    .profile-container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 2rem 1rem 4rem;
        color: var(--rp-text-primary);
        background-color: var(--rp-bg-page);
        font-family: "Inter", sans-serif;
        min-height: 100vh;
    }

    /* --- Compact Mode --- */
    .profile-container.compact {
        padding: 1rem 0.75rem 2rem;
    }

    .profile-container.compact .hero-section {
        margin-bottom: 1.5rem;
    }

    .profile-container.compact .project-title {
        font-size: 1.75rem;
    }

    .profile-container.compact .subtitle {
        font-size: 0.95rem;
    }

    .profile-container.compact .section-title-row h3 {
        font-size: 1.25rem;
    }

    .profile-container.compact .box-card {
        padding: 0.75rem;
    }

    .profile-container.compact .assets-grid {
        gap: 1rem;
    }

    .profile-container.compact .asset-card {
        min-height: 120px;
        padding: 1rem;
    }

    .profile-container.compact .asset-amount {
        font-size: 1.5rem;
    }

    /* --- More Boxes Hint --- */
    .more-boxes-hint {
        text-align: center;
        color: var(--rp-text-muted);
        font-size: 0.875rem;
        padding: 1rem;
        background: var(--rp-bg-hover);
        border-radius: 0.5rem;
        margin-top: 1rem;
    }

    /* --- Refined Profile Switcher --- */
    .profile-switcher-v2 {
        margin-bottom: 2.5rem;
        position: relative;
        z-index: 100;
        background: var(--rp-bg-hover);
        border: 1px solid var(--rp-border-subtle);
        border-radius: 1.25rem;
        backdrop-filter: blur(12px);
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .profile-switcher-v2.expanded {
        background: var(--rp-bg-hover);
        border-color: var(--rp-accent-primary);
        box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15);
    }

    .switcher-main-row {
        display: flex;
        align-items: center;
        padding: 0.75rem 1rem;
        gap: 1rem;
    }

    .current-profile-info {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 1rem;
        cursor: pointer;
        padding: 0.5rem;
        border-radius: 0.75rem;
        transition: background 0.2s;
        /* Button reset styles */
        background: transparent;
        border: none;
        color: inherit;
        font: inherit;
        text-align: left;
        width: 100%;
        min-width: 0;
    }

    .current-profile-info:hover {
        background: var(--rp-bg-hover);
    }

    .profile-avatar {
        width: 2.5rem;
        height: 2.5rem;
        background: linear-gradient(
            135deg,
            var(--rp-accent-primary),
            var(--rp-accent-secondary)
        );
        border-radius: 0.75rem;
        display: flex;
        align-items: center;
        justify-content: center;
        color: hsl(var(--primary-foreground));
        font-size: 1.25rem;
        box-shadow: 0 4px 12px var(--rp-accent-primary-20);
    }

    .profile-meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .profile-types-container {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
        min-width: 0;
    }

    .profile-type-badge {
        font-size: 0.6rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: hsl(var(--primary-foreground));
        background: var(--rp-accent-primary);
        padding: 0.1rem 0.4rem;
        border-radius: 4px;
    }

    .profile-id-main {
        font-size: 1rem;
        font-weight: 600;
        color: var(--rp-text-secondary);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
            monospace;
        display: block;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .chevron-icon {
        color: var(--rp-text-muted);
        font-size: 0.875rem;
        transition: transform 0.3s;
    }

    .expanded .chevron-icon {
        transform: rotate(180deg);
    }

    .create-profile-btn-v2 {
        width: 2.5rem;
        height: 2.5rem;
        border-radius: 0.75rem;
        background: var(--rp-bg-hover);
        border: 1px solid var(--rp-border-subtle);
        color: var(--rp-text-muted);
        cursor: pointer;
        transition: all 0.2s;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .create-profile-btn-v2:hover {
        background: var(--rp-accent-primary-10);
        border-color: var(--rp-accent-primary);
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    /* --- Dropdown --- */
    .profiles-dropdown {
        border-top: 1px solid var(--rp-border-subtle);
        padding: 1rem;
        max-height: 300px;
        overflow-y: auto;
    }

    .dropdown-header {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--rp-text-muted);
        text-transform: uppercase;
        margin-bottom: 0.75rem;
        padding-left: 0.5rem;
    }

    .dropdown-list {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .dropdown-item {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0.75rem;
        background: transparent;
        border: 1px solid transparent;
        border-radius: 0.75rem;
        cursor: pointer;
        transition: all 0.2s;
        width: 100%;
        text-align: left;
    }

    .dropdown-item:hover {
        background: var(--rp-bg-hover);
    }

    .dropdown-item.active {
        background: var(--rp-bg-hover);
        border-color: var(--rp-accent-primary);
    }

    .item-icon {
        width: 2rem;
        height: 2rem;
        border-radius: 0.5rem;
        background: var(--rp-bg-hover);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--rp-text-muted);
    }

    .active .item-icon {
        background: var(--rp-accent-primary-10);
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    .item-content {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .item-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        min-width: 0;
    }

    .item-types {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
        min-width: 0;
    }

    .item-type {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--rp-accent-text, var(--rp-accent-primary));
        background: var(--rp-accent-primary-10);
        padding: 0.05rem 0.3rem;
        border-radius: 3px;
    }

    .item-id {
        font-size: 0.75rem;
        color: var(--rp-text-muted);
        font-family: ui-monospace, monospace;
        flex-shrink: 0;
        white-space: nowrap;
    }

    .item-erg {
        font-size: 0.75rem;
        color: var(--rp-text-muted);
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .check-icon {
        color: var(--rp-accent-text, var(--rp-accent-primary));
        font-size: 0.875rem;
        flex-shrink: 0;
        margin-left: auto;
    }

    .terminology-tip {
        margin-left: 0.5rem;
        font-size: 0.875rem;
    }

    /* --- Hero Section --- */
    .hero-section {
        text-align: center;
        margin-bottom: 3rem;
    }

    .project-title {
        font-size: 2.5rem;
        font-weight: 800;
        margin-bottom: 1rem;
        background: linear-gradient(
            to right,
            hsl(var(--foreground)),
            var(--rp-accent-text, var(--rp-accent-primary))
        );
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        display: inline-block;
    }

    .subtitle {
        font-size: 1.125rem;
        color: var(--rp-text-muted);
        max-width: 42rem;
        margin: 0 auto;
    }

    .profile-score-display {
        margin: 1.5rem 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.25rem;
    }

    .score-label {
        font-size: 0.875rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--rp-text-muted);
        font-weight: 600;
    }

    .score-value {
        font-size: 3rem;
        font-weight: 800;
        color: var(--rp-accent-text, var(--rp-accent-primary));
        text-shadow: 0 0 20px var(--rp-score-glow);
        line-height: 1;
    }

    .score-value .unit {
        font-size: 1.5rem;
        margin-left: 0.25rem;
        color: var(--rp-accent-secondary);
    }

    @media (max-width: 640px) {
        .switcher-main-row {
            gap: 0.75rem;
            padding: 0.75rem;
        }

        .current-profile-info {
            gap: 0.75rem;
            padding: 0.25rem;
        }

        .item-top {
            align-items: flex-start;
            flex-direction: column;
            gap: 0.35rem;
        }

        .item-id {
            flex-shrink: 1;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
        }
    }

    .main-tabs-container {
        display: flex;
        gap: 1rem;
        margin-bottom: 2rem;
        border-bottom: 1px solid var(--rp-border-subtle);
        padding-bottom: 1rem;
    }

    .main-tab-btn {
        background: transparent;
        border: none;
        color: var(--rp-text-muted);
        padding: 0.75rem 1.25rem;
        font-size: 1rem;
        font-weight: 600;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        border-radius: 0.5rem;
        transition: all 0.2s;
    }

    .main-tab-btn:hover {
        background: var(--rp-bg-hover);
        color: var(--rp-text-secondary);
    }

    .main-tab-btn.active {
        background: var(--rp-accent-primary-10);
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    .tab-count {
        font-size: 0.75rem;
        background: var(--rp-border-subtle);
        color: var(--rp-text-secondary);
        padding: 0.1rem 0.5rem;
        border-radius: 1rem;
    }

    .main-tab-btn.active .tab-count {
        background: var(--rp-accent-primary-20);
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    .issuer-rep {
        color: var(--rp-accent-text, var(--rp-accent-primary));
        font-weight: 600;
        margin-left: 0.25rem;
    }

    /* --- Sacrificed Assets --- */
    .section-title-row {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 1.5rem;
        width: 100%;
    }

    .icon-circle {
        padding: 0.5rem;
        border-radius: 9999px;
        display: flex;
        align-items: center;
        justify-content: center;
        background-color: var(--rp-accent-primary-10);
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    .sacrificed-assets h3,
    .received-opinions-section h3,
    .boxes-section h3 {
        font-size: 1.5rem;
        font-weight: 700;
        color: var(--rp-text-secondary);
        margin: 0;
    }

    .received-opinions-section {
        margin-bottom: 2rem;
    }

    .assets-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 1.5rem;
    }

    @media (min-width: 640px) {
        .assets-grid {
            grid-template-columns: repeat(2, 1fr);
        }
    }
    @media (min-width: 1024px) {
        .assets-grid {
            grid-template-columns: repeat(3, 1fr);
        }
    }

    .asset-card {
        border-radius: 0.75rem;
        padding: 1.5rem;
        position: relative;
        overflow: hidden;
        min-height: 160px;
        display: flex;
        flex-direction: column;
    }

    .asset-card.color-gradient {
        background: linear-gradient(
            to bottom right,
            var(--rp-accent-primary-05),
            var(--rp-accent-primary-10)
        );
        border: 1px solid var(--rp-accent-primary-20);
    }

    .asset-card.dark-card {
        background-color: var(--rp-bg-card);
        border: 1px solid var(--rp-border-subtle);
        transition: border-color 0.2s;
    }
    .asset-card.dark-card:hover {
        border-color: var(--rp-accent-primary-30);
    }

    .card-content {
        position: relative;
        z-index: 10;
        display: flex;
        flex-direction: column;
        height: 100%;
    }

    .badge-row {
        display: flex;
        justify-content: flex-end;
        margin-bottom: 1.5rem;
    }

    .badge {
        font-size: 0.625rem;
        font-weight: 700;
        padding: 0.125rem 0.5rem;
        border-radius: 9999px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }

    .badge.color {
        background-color: var(--rp-accent-primary-10);
        color: var(--rp-accent-text, var(--rp-accent-primary));
        border: 1px solid var(--rp-accent-primary-30);
    }

    .asset-info {
        margin-top: auto;
    }

    .asset-label {
        font-size: 0.75rem;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--rp-text-muted);
        margin-bottom: 0.25rem;
    }

    .asset-amount {
        font-size: 1.875rem;
        font-weight: 700;
        color: var(--rp-text-secondary);
        line-height: 1;
    }

    .unit {
        font-size: 1.125rem;
        font-weight: 400;
        color: var(--rp-text-muted);
    }

    /* --- Liquid Fire Animation --- */
    .liquid-fire-container {
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 6rem;
        overflow: hidden;
        pointer-events: none;
        z-index: 0;
    }

    .wave-box {
        position: absolute;
        width: 300%;
        height: 300%;
        left: -100%;
        bottom: -285%;
        background-color: rgba(167, 167, 167, 0.05);
        border-radius: 45%;
        animation: rotate 12s linear infinite;
    }

    .wave-box:nth-child(2) {
        bottom: -290%;
        background-color: rgba(167, 167, 167, 0.08);
        border-radius: 40% 45% 40% 45% / 40% 40% 45% 45%;
        animation: rotate 18s linear infinite reverse;
    }

    .wave-box:nth-child(3) {
        bottom: -295%;
        background-color: rgba(167, 167, 167, 0.05);
        border-radius: 42% 38% 45% 40% / 40% 45% 40% 38%;
        animation: rotate 25s linear infinite;
    }

    @keyframes rotate {
        0% {
            transform: rotate(0deg);
        }
        100% {
            transform: rotate(360deg);
        }
    }

    /* --- Divider --- */
    .divider {
        border-top: 1px solid var(--rp-border-subtle);
        margin: 2rem 0;
    }

    /* --- Technical Details --- */
    .technical-details {
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-bottom: 2rem;
        gap: 1rem;
    }

    .token-id-display {
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .token-id-display .label {
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--rp-text-muted);
        margin-bottom: 0.25rem;
    }

    .token-id-display .value {
        font-size: 1.25rem;
        font-weight: 500;
        color: var(--rp-text-secondary);
    }

    .mono {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
            monospace;
        word-break: break-all;
    }

    /* --- Filter Menu --- */
    .filter-menu {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-bottom: 1.5rem;
    }

    .filter-badge {
        background: transparent;
        border: 1px solid var(--rp-border-subtle);
        color: var(--rp-text-muted);
        padding: 0.5rem 1rem;
        border-radius: 9999px;
        font-size: 0.875rem;
        cursor: pointer;
        transition: all 0.2s;
    }

    .filter-badge:hover {
        background: var(--rp-bg-hover);
        color: var(--rp-text-primary);
    }

    .filter-badge.active {
        background: var(--rp-accent-primary);
        color: hsl(var(--primary-foreground));
        border-color: var(--rp-accent-primary);
        font-weight: 600;
    }

    /* --- Boxes Grid --- */
    .boxes-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 1rem;
    }

    .box-card {
        background: var(--rp-bg-hover);
        border: 1px solid var(--rp-border-subtle);
        border-left-width: 4px;
        border-radius: 0.5rem;
        padding: 1rem;
        transition: all 0.2s;
    }

    .box-card:hover {
        background: var(--rp-bg-hover);
    }

    .box-card.positive {
        border-left-color: var(--rp-positive-color);
    }

    .box-card.negative {
        border-left-color: var(--rp-danger-color);
    }

    .box-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 0.75rem;
    }

    .box-type {
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--rp-text-secondary);
        background: var(--rp-border-subtle);
        padding: 0.125rem 0.5rem;
        border-radius: 0.25rem;
    }

    .polarization-icon {
        font-size: 1.25rem;
    }

    .positive .polarization-icon {
        color: var(--rp-positive-color);
    }
    .negative .polarization-icon {
        color: var(--rp-danger-color);
    }

    .box-body {
        font-size: 0.875rem;
        color: var(--rp-text-secondary);
    }

    .info-row {
        margin-bottom: 0.5rem;
        display: flex;
        gap: 0.5rem;
    }

    .info-row .label {
        color: var(--rp-text-muted);
        min-width: 60px;
    }

    .info-row .value {
        color: var(--rp-text-secondary);
        word-break: break-all;
    }

    .small {
        font-size: 0.75rem;
    }

    .content-text {
        font-style: italic;
        color: var(--rp-text-muted);
    }

    .box-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        margin-top: 1rem;
        border-top: 1px solid var(--rp-border-subtle);
        padding-top: 1rem;
    }

    .locked-badge {
        font-size: 0.75rem;
        color: var(--rp-text-muted);
        background: var(--rp-bg-hover);
        padding: 0.25rem 0.6rem;
        border-radius: 2rem;
        display: flex;
        align-items: center;
        gap: 0.4rem;
        font-weight: 500;
    }

    .icon-button {
        background: transparent;
        border: none;
        color: var(--rp-text-muted);
        cursor: pointer;
        padding: 0.25rem;
        transition: color 0.2s;
    }

    .icon-button:hover {
        color: var(--rp-text-primary);
    }
    .icon-button.delete:hover {
        color: var(--rp-danger-color);
    }

    /* --- Forms & Buttons --- */
    .primary-button {
        background: var(--rp-accent-primary);
        color: hsl(var(--primary-foreground));
        border: none;
        padding: 0.75rem 1.5rem;
        border-radius: 0.375rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.2s;
    }
    .primary-button:hover {
        background: var(--rp-accent-secondary);
    }
    .primary-button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .secondary-button {
        background: var(--rp-border-subtle);
        color: var(--rp-text-primary);
        border: none;
        padding: 0.5rem 1rem;
        border-radius: 0.375rem;
        cursor: pointer;
        transition: background 0.2s;
    }
    .secondary-button:hover {
        background: var(--rp-bg-hover);
    }

    .cancel-button {
        background: transparent;
        border: 1px solid var(--rp-border-color);
        color: var(--rp-text-muted);
        padding: 0.5rem 1rem;
        border-radius: 0.375rem;
        cursor: pointer;
    }
    .cancel-button:hover {
        border-color: var(--rp-text-secondary);
        color: var(--rp-text-secondary);
    }

    .form-card {
        background: var(--rp-bg-card);
        border: 1px solid var(--rp-border-color);
        padding: 1.5rem;
        border-radius: 0.5rem;
        margin-top: 1rem;
    }

    .form-group {
        margin-bottom: 1rem;
    }
    .form-group label,
    .field-label {
        display: block;
        margin-bottom: 0.5rem;
        color: var(--rp-text-secondary);
        font-size: 0.875rem;
    }
    .form-group textarea {
        width: 100%;
        background: var(--rp-bg-input);
        border: 1px solid var(--rp-border-color);
        color: var(--rp-text-primary);
        padding: 0.5rem;
        border-radius: 0.25rem;
        min-height: 100px;
    }

    .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
    }

    .feedback {
        padding: 1rem;
        border-radius: 0.375rem;
        margin-bottom: 1.5rem;
        text-align: center;
    }
    .feedback.success {
        background: var(--rp-success-soft);
        color: var(--rp-success-color);
        border: 1px solid var(--rp-success-border);
    }
    .feedback.error {
        background: var(--rp-danger-soft);
        color: var(--rp-danger-color);
        border: 1px solid var(--rp-danger-border);
    }

    .center-text {
        text-align: center;
    }
    .info-card {
        background: var(--rp-bg-card);
        padding: 2rem;
        border-radius: 0.5rem;
        border: 1px solid var(--rp-border-color);
    }
    .no-results {
        text-align: center;
        color: var(--rp-text-muted);
        margin-top: 2rem;
        font-style: italic;
    }
    .filter-container {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 1rem;
        margin-bottom: 1.5rem;
    }

    .secondary-filters-column {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
    }

    .secondary-filters {
        display: flex;
        align-items: center;
        width: 100%;
    }

    .filter-group-with-info {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        width: 100%;
    }

    .locked-filter-group {
        display: flex;
        gap: 0.5rem;
        flex: 1;
    }

    .locked-filter-group .filter-badge {
        flex: 1;
        justify-content: center;
    }

    .self-filter {
        flex: 1;
        justify-content: center;
    }

    .self-filter.active {
        background: var(--rp-self-filter-soft);
        border-color: var(--rp-self-filter-color);
        color: var(--rp-self-filter-color);
    }

    .info-tooltip-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
    }

    .info-tooltip-wrap-inline {
        vertical-align: middle;
    }

    .info-tooltip-wrap-top .info-tooltip-bubble {
        top: auto;
        bottom: calc(100% + 0.65rem);
        right: auto;
        left: 50%;
        transform: translateX(-50%);
    }

    .info-tooltip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--rp-text-muted);
        cursor: pointer;
        font-size: 1.1rem;
        transition: color 0.2s;
        background: transparent;
        border: 0;
        padding: 0;
    }

    .info-tooltip:hover,
    .info-tooltip[aria-expanded="true"] {
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    .info-tooltip-bubble {
        position: absolute;
        top: calc(100% + 0.5rem);
        right: 0;
        width: min(20rem, calc(100vw - 2rem));
        padding: 0.75rem 0.9rem;
        border-radius: 0.75rem;
        border: 1px solid var(--rp-border-subtle);
        background: color-mix(
            in srgb,
            var(--rp-bg-card) 92%,
            rgba(0, 0, 0, 0.65)
        );
        color: var(--rp-text-secondary);
        font-size: 0.85rem;
        line-height: 1.45;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.15);
        z-index: 20;
        backdrop-filter: blur(10px);
    }

    .main-action-label {
        font-size: 0.75rem;
        font-weight: 700;
        color: var(--rp-main-accent);
        display: flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.25rem 0.5rem;
        background: var(--rp-main-accent-soft);
        border-radius: 6px;
    }

    .main-selector {
        color: var(--rp-text-muted);
    }

    .main-selector:hover {
        color: var(--rp-main-accent) !important;
        background: var(--rp-main-accent-soft) !important;
    }
    .warning-text {
        color: var(--rp-danger-color);
        font-size: 0.75rem;
        margin-top: 0.25rem;
    }

    /* --- Editor Toggle --- */
    .editor-toggle {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 0.75rem;
    }

    .toggle-btn {
        padding: 0.4rem 0.8rem;
        border-radius: 0.5rem;
        background: var(--rp-bg-hover);
        border: 1px solid var(--rp-border-subtle);
        color: var(--rp-text-muted);
        font-size: 0.75rem;
        cursor: pointer;
        transition: all 0.2s;
    }

    .toggle-btn:hover {
        background: var(--rp-bg-hover);
    }

    .toggle-btn.active {
        background: var(--rp-accent-primary);
        color: hsl(var(--primary-foreground));
        border-color: var(--rp-accent-primary);
    }

    /* --- KV Editor --- */
    .kv-editor {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .kv-row {
        display: flex;
        gap: 0.5rem;
        align-items: center;
    }

    .kv-row input {
        flex: 1;
        background: var(--rp-bg-input);
        border: 1px solid var(--rp-border-subtle);
        border-radius: 0.5rem;
        padding: 0.5rem;
        color: var(--rp-text-primary);
        font-size: 0.875rem;
    }

    .remove-kv {
        background: transparent;
        border: none;
        color: var(--rp-text-muted);
        cursor: pointer;
        padding: 0.25rem;
        transition: color 0.2s;
    }

    .remove-kv:hover {
        color: var(--rp-danger-color);
    }

    .add-kv-btn {
        margin-top: 0.5rem;
        background: var(--rp-bg-hover);
        border: 1px dashed var(--rp-border-subtle);
        color: var(--rp-text-muted);
        padding: 0.5rem;
        border-radius: 0.5rem;
        cursor: pointer;
        font-size: 0.875rem;
        transition: all 0.2s;
    }

    .add-kv-btn:hover {
        background: var(--rp-bg-hover);
        border-color: var(--rp-accent-primary);
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    textarea.mono {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
            monospace;
    }

    /* --- Sacrifice Form --- */
    .sacrifice-toggle-btn {
        background: var(--rp-accent-primary-10);
        color: var(--rp-accent-text, var(--rp-accent-primary));
        border: 1px solid var(--rp-accent-primary-30);
        padding: 0.4rem 0.8rem;
        border-radius: 0.5rem;
        font-size: 0.875rem;
        cursor: pointer;
        transition: all 0.2s;
        margin-left: auto;
    }

    .sacrifice-toggle-btn:hover {
        background: var(--rp-accent-primary-20);
        border-color: var(--rp-accent-primary);
    }

    .sacrifice-form {
        margin-bottom: 2rem;
        animation: slideDown 0.3s ease-out;
    }

    @keyframes slideDown {
        from {
            opacity: 0;
            transform: translateY(-10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .sacrifice-form h4 {
        margin-top: 0;
        margin-bottom: 0.5rem;
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    .small-text {
        font-size: 0.875rem;
        color: var(--rp-text-muted);
        margin-bottom: 1.5rem;
    }

    .sacrifice-form .form-group input {
        width: 100%;
        background: var(--rp-bg-input);
        border: 1px solid var(--rp-border-color);
        color: var(--rp-text-primary);
        padding: 0.6rem;
        border-radius: 0.375rem;
        font-family: inherit;
    }

    .sacrifice-form .form-group input:focus {
        outline: none;
        border-color: var(--rp-accent-primary);
        box-shadow: 0 0 0 2px var(--rp-accent-primary-10);
    }

    /* --- Multi-Token Sacrifice --- */
    .selected-tokens-list {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        margin-bottom: 1rem;
    }

    .selected-token-item {
        display: flex;
        align-items: center;
        gap: 1rem;
        background: var(--rp-bg-hover);
        padding: 0.5rem 0.75rem;
        border-radius: 0.5rem;
        border: 1px solid var(--rp-border-subtle);
    }

    .token-info-mini {
        flex: 1;
        display: flex;
        flex-direction: column;
    }

    .token-info-mini .token-name {
        font-weight: 600;
        color: var(--rp-text-secondary);
        font-size: 0.875rem;
    }

    .token-info-mini .token-max {
        font-size: 0.7rem;
        color: var(--rp-text-muted);
    }

    .selected-token-item input {
        width: 100px !important;
        padding: 0.4rem !important;
        font-size: 0.875rem !important;
    }

    .remove-token-btn {
        background: transparent;
        border: none;
        color: var(--rp-text-muted);
        cursor: pointer;
        transition: color 0.2s;
    }

    .remove-token-btn:hover {
        color: var(--rp-danger-color);
    }

    .token-selector-container {
        position: relative;
    }

    .add-token-trigger {
        width: 100%;
        background: var(--rp-bg-hover);
        border: 1px dashed var(--rp-border-subtle);
        color: var(--rp-text-muted);
        padding: 0.75rem;
        border-radius: 0.5rem;
        cursor: pointer;
        font-size: 0.875rem;
        transition: all 0.2s;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
    }

    .add-token-trigger:hover {
        background: var(--rp-accent-primary-05);
        border-color: var(--rp-accent-primary);
        color: var(--rp-accent-text, var(--rp-accent-primary));
    }

    .token-dropdown {
        position: relative;
        margin-top: 0.5rem;
        width: 100%;
        background: var(--rp-bg-card);
        border: 1px solid var(--rp-border-color);
        border-radius: 0.5rem;
        box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15);
        max-height: 200px;
        overflow-y: auto;
        padding: 0.5rem;
    }

    .dropdown-option {
        width: 100%;
        display: flex;
        justify-content: space-between;
        padding: 0.6rem 0.75rem;
        background: transparent;
        border: none;
        color: var(--rp-text-secondary);
        cursor: pointer;
        border-radius: 0.375rem;
        font-size: 0.875rem;
        transition: background 0.2s;
    }

    .dropdown-option:hover:not(:disabled) {
        background: var(--rp-bg-hover);
    }

    .dropdown-option:disabled {
        opacity: 0.3;
        cursor: not-allowed;
    }

    .opt-amount {
        color: var(--rp-text-muted);
        font-family: ui-monospace, monospace;
    }

    .dropdown-empty {
        text-align: center;
        color: var(--rp-text-muted);
        font-size: 0.875rem;
        padding: 1rem;
    }
</style>
