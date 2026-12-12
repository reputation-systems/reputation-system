<script>export let kind;
$:
  pointer = kind === "proof-pointer";
$:
  text = kind === "proof-pointer" ? "Proof pointer" : kind === "opinion" ? "Opinion" : kind === "profile" ? "Profile" : kind;
</script>

<span
    class="badge {pointer
        ? 'border-pointer/30 bg-pointer-bg text-pointer-text'
        : 'border-border bg-muted text-muted-foreground'}">{text}</span
>
