<script lang="ts">
    import { onMount, onDestroy } from "svelte";
    import { registerType } from "$lib/store";
    import { parseDescriptor, serializeDescriptor } from "$lib/descriptors";
    import type { OpinionType } from "$lib/ReputationProof";

    export let types: Map<string, OpinionType>;

    let isFormCollapsed = false;

    // --- Form State ---
    // A type has no deployment: its id is the digest of its formal. The tags and the prose
    // give context to a person and are not a part of the id.
    let newTags = "";
    let newProse = "";
    let newFormal = "name=\nclass=opinion-type\nabout=\nobject=\ncontent=";
    let isRepProof = false;
    let creationError = "";
    let creationSuccessMessage = "";

    // --- Logic for Collapsible Form ---
    const handleScroll = () => {
        if (window.scrollY > 20) {
            isFormCollapsed = true;
        } else if (window.scrollY < 5) {
            isFormCollapsed = false;
        }
    };

    onMount(() => {
        window.addEventListener("scroll", handleScroll, { passive: true });
    });

    onDestroy(() => {
        window.removeEventListener("scroll", handleScroll);
    });

    function descriptorText(): string {
        return serializeDescriptor({
            tags: newTags.split(",").map((t) => t.trim()).filter(Boolean),
            prose: newProse,
            formal: newFormal.replace(/\n+$/, ""),
        });
    }

    // The id that the formal gives, shown before the user adds it.
    $: previewId = (() => {
        try {
            return parseDescriptor(descriptorText()).digest;
        } catch {
            return "";
        }
    })();

    // --- Add a type: it goes in the registry of this browser ---
    function addType() {
        creationError = "";
        creationSuccessMessage = "";
        try {
            const type = registerType(descriptorText(), isRepProof);
            creationSuccessMessage = `Type added. Its id (R4) is ${type.id}`;
            newTags = newProse = "";
            isRepProof = false;
        } catch (e: any) {
            creationError = e.message || "The descriptor is not valid.";
        }
    }

    function copyToClipboard(text: string) {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand("copy");
        } catch (err) {
            console.error("Failed to copy text: ", err);
        }
        document.body.removeChild(textArea);
    }
</script>

<svelte:head>
    <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.1.1/css/all.min.css"
        integrity="sha512-KfkfwYDsLkIlwQp6LFnl8zNdLGxu9YAA1QvwINks4PhcElQSvqcyVLLD9aMhXd13uQjoXtEKNosOWaZqXgel0g=="
        crossorigin="anonymous"
        referrerpolicy="no-referrer"
    />
</svelte:head>

<div class="types-container">
    <div class="form-box" class:collapsed={isFormCollapsed}>
        <h2 class="form-title">
            Add a Type
            <div
                class="info-tooltip"
                title="An opinion type is identified by the digest of its formal. It needs no token and no deployment: any formal can go on the ledger. A reader only uses the opinions whose formal it knows."
            >
                <i class="fas fa-question-circle"></i>
            </div>
        </h2>
        <p class="form-description">
            Write the descriptor of a type: tags, prose and formal. The id of the
            type is the digest of the formal only. It is kept in this browser.
        </p>
        <form class="form" on:submit|preventDefault={addType}>
            <div class="form-grid">
                <input
                    class="form-input full-width"
                    bind:value={newTags}
                    placeholder="Tags, separated by commas. The first tag is the name."
                    required
                />
                <textarea
                    class="form-input"
                    bind:value={newProse}
                    placeholder="Prose: what the type is for, in context..."
                    required
                    rows="4"
                ></textarea>
                <textarea
                    class="form-input"
                    bind:value={newFormal}
                    placeholder="Formal: lines of key=value"
                    required
                    rows="6"
                ></textarea>
            </div>

            <div class="checkbox-container">
                <input
                    type="checkbox"
                    id="is-reputation-proof"
                    class="form-checkbox"
                    bind:checked={isRepProof}
                />
                <label for="is-reputation-proof"
                    >The object is the id of another proof token
                    <div
                        class="info-tooltip"
                        title="If checked, the reputation is computed by following the object to the proof that it names."
                    >
                        <i class="fas fa-question-circle"></i>
                    </div>
                </label>
            </div>

            {#if previewId}
                <p class="type-id" title={previewId}>ID: {previewId}</p>
            {/if}

            <button class="form-button" type="submit">Add Type</button>

            {#if creationError}
                <p class="error-message">{creationError}</p>
            {/if}
            {#if creationSuccessMessage}
                <p class="success-message">{creationSuccessMessage}</p>
            {/if}
        </form>
    </div>

    <div class="list-area">
        <h3 class="list-title">Known Types ({types.size})</h3>
        <div class="list-container">
            {#if types.size > 0}
                <ul class="types-list">
                    {#each Array.from(types.values()) as type (type.id)}
                        <li class="type-item">
                            <div class="type-header">
                                <span class="type-name">{type.name}</span>
                                <div class="version-wrapper">
                                    {#if type.isRepProof}
                                        <span class="proof-tag">Proof pointer</span>
                                    {/if}
                                </div>
                            </div>
                            <p class="type-description">{type.description}</p>
                            {#if type.tags.length > 0}
                                <p class="type-schema">Tags: {type.tags.join(", ")}</p>
                            {/if}
                            {#if type.prose}
                                <details>
                                    <summary>Prose and formal</summary>
                                    <p class="type-description" style="white-space: pre-wrap">{type.prose}</p>
                                    <pre class="type-description">{type.formal}</pre>
                                </details>
                            {/if}
                            <div class="type-footer">
                                <span class="type-id" title={type.id}
                                    >ID: {type.id}</span
                                >
                                <button
                                    class="copy-button"
                                    on:click={() => copyToClipboard(type.id)}
                                    title="Copy the id (R4)"
                                >
                                    <i class="far fa-copy"></i>
                                </button>
                            </div>
                        </li>
                    {/each}
                </ul>
            {:else}
                <div class="no-results-box">
                    <p>No types known.</p>
                </div>
            {/if}
        </div>
    </div>
</div>

<style>
    .success-message {
        color: #a7f3d0;
        background-color: rgba(52, 211, 153, 0.1);
        border: 1px solid #34d399;
        padding: 0.75rem;
        border-radius: 6px;
        margin-top: 1rem;
        font-family: monospace;
        word-break: break-all;
    }
    .info-tooltip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--amber-text);
        font-size: 0.9rem;
        cursor: help;
        margin-left: 0.5rem;
        vertical-align: middle;
        transition: transform 0.2s ease;
    }
    .info-tooltip:hover {
        transform: scale(1.2);
    }
    .types-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 2rem 1rem;
        gap: 2rem;
    }

    .form-box {
        width: 100%;
        max-width: 800px;

        /* --- NUEVA ESTRATEGIA DE POSICIONAMIENTO --- */
        position: sticky;
        top: 70px; /* Se pega 70px desde arriba (para dejar espacio a la barra de nav) */
        z-index: 10;

        /* --- NUEVA ESTRATEGIA DE ANIMACIÓN --- */
        transition:
            transform 0.5s ease-in-out,
            opacity 0.5s ease-in-out;

        /* Estilos visuales (sin cambios) */
        padding: 2rem;
        border-radius: 12px;
        background-color: hsl(var(--card));
        border: 1px solid hsl(var(--border));
        box-shadow: 0 5px 15px rgba(0, 0, 0, 0.15);
    }

    .form-box.collapsed {
        /* Lo deslizamos hacia arriba hasta ocultarlo */
        transform: translateY(-120%);
        opacity: 0;
        pointer-events: none; /* Evita que se pueda interactuar con el formulario oculto */
    }

    .form-title {
        font-size: 1.75rem;
        margin: 0 0 0.5rem 0;
        text-align: center;
        color: var(--amber-text);
    }
    .form-description {
        margin: 0 0 1.5rem 0;
        color: hsl(var(--muted-foreground));
        font-size: 0.95rem;
        text-align: center;
    }
    .form-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 1rem;
        margin-bottom: 1rem;
    }
    .form-input {
        width: 100%;
        box-sizing: border-box;
        padding: 0.75rem;
        font-size: 1rem;
        border-radius: 6px;
        border: 1px solid hsl(var(--input));
        background-color: hsl(var(--muted));
        color: hsl(var(--foreground));
    }
    .form-input:disabled {
        background-color: hsl(var(--muted) / 0.5);
        cursor: not-allowed;
    }
    textarea.form-input {
        resize: vertical;
    }
    .checkbox-container {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 1.5rem;
        color: hsl(var(--muted-foreground));
    }
    .form-checkbox {
        width: 1.15rem;
        height: 1.15rem;
        accent-color: #fbbf24;
        cursor: pointer;
    }
    .form-button {
        width: 100%;
        padding: 0.8rem 1.5rem;
        border: none;
        border-radius: 6px;
        font-weight: bold;
        cursor: pointer;
        background-color: #fbbf24;
        color: hsl(var(--primary-foreground));
        font-size: 1.1rem;
    }
    .form-button:disabled {
        background-color: hsl(var(--muted));
        color: hsl(var(--muted-foreground));
        cursor: not-allowed;
    }
    .list-area {
        width: 100%;
        max-width: 1100px;
        text-align: center;
    }
    .list-title {
        font-size: 1.5rem;
        color: hsl(var(--foreground));
        border-bottom: 1px solid hsl(var(--border));
        padding-bottom: 0.5rem;
        margin-bottom: 1.5rem;
    }
    .loader {
        margin: 1rem auto;
        border: 4px solid hsl(var(--muted));
        border-top: 4px solid #fbbf24;
        border-radius: 50%;
        width: 40px;
        height: 40px;
        animation: spin 1s linear infinite;
    }
    @keyframes spin {
        0% {
            transform: rotate(0deg);
        }
        100% {
            transform: rotate(360deg);
        }
    }
    .types-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }
    .type-item {
        background-color: hsl(var(--muted));
        padding: 1.5rem;
        border-radius: 8px;
        border: 1px solid hsl(var(--border));
        text-align: left;
    }
    .type-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin-bottom: 0.5rem;
    }
    .type-name {
        font-size: 1.25rem;
        font-weight: bold;
        color: var(--amber-text);
    }
    .type-description {
        color: hsl(var(--muted-foreground));
        margin: 0.5rem 0 1rem 0;
        font-style: italic;
    }
    .type-schema {
        font-size: 0.9rem;
        margin: 0.5rem 0 1rem 0;
        /* schema URIs can be long unbroken strings (even inline JSON) */
        overflow-wrap: anywhere;
    }
    .type-schema a {
        color: var(--amber-text);
        text-decoration: none;
    }
    .type-schema a:hover {
        text-decoration: underline;
    }
    .type-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background-color: hsl(var(--card));
        padding: 0.5rem 1rem;
        margin: 1rem -1.5rem -1.5rem -1.5rem;
        border-bottom-left-radius: 8px;
        border-bottom-right-radius: 8px;
        border-top: 1px solid hsl(var(--border));
    }
    .type-id {
        font-family: monospace;
        font-size: 0.85rem;
        color: hsl(var(--muted-foreground));
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 20ch;
    }
    .copy-button {
        background: none;
        border: none;
        color: hsl(var(--muted-foreground));
        cursor: pointer;
        font-size: 1rem;
    }
    .copy-button:hover {
        color: var(--amber-text);
    }
    .error-message {
        color: #ff6b6b;
        background-color: rgba(255, 107, 107, 0.1);
        border: 1px solid #ff6b6b;
        padding: 0.75rem;
        border-radius: 6px;
        margin-top: 1rem;
    }
    .no-results-box {
        padding: 2rem;
        background-color: hsl(var(--card));
        border-radius: 8px;
    }
    .version-wrapper {
        display: flex;
        align-items: center;
        gap: 0.75rem;
    }
    .proof-tag {
        background-color: #8b5cf6a8;
        color: white;
        padding: 0.2rem 0.6rem;
        border-radius: 9999px;
        font-size: 0.7rem;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        line-height: 1.2;
    }
</style>
