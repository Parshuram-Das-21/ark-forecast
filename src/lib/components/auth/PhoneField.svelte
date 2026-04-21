<script lang="ts">
  // US-only phone input. External value is E.164 (+1 + 10 digits).
  // The field itself only lets users type digits and shows them formatted.
  // When we add other countries, swap this for a country-picker variant.

  export let name: string;
  export let id: string = name;
  export let label: string = 'Phone number';
  export let value: string = ''; // E.164 — e.g. "+14155550123"
  export let error: string | undefined = undefined;
  export let required: boolean = true;
  export let hint: string | undefined = undefined;

  const COUNTRY_CODE = '+1';
  const COUNTRY_LABEL = 'United States (+1)';
  const MAX_DIGITS = 10;

  // --- derive the 10-digit local portion from the E.164 value ---
  $: digits = (() => {
    if (!value) return '';
    if (value.startsWith(COUNTRY_CODE)) return value.slice(COUNTRY_CODE.length).replace(/\D/g, '').slice(0, MAX_DIGITS);
    return value.replace(/\D/g, '').slice(0, MAX_DIGITS);
  })();

  const formatDisplay = (d: string): string => {
    const a = d.slice(0, 3);
    const b = d.slice(3, 6);
    const c = d.slice(6, 10);
    if (d.length === 0) return '';
    if (d.length <= 3) return `(${a}`;
    if (d.length <= 6) return `(${a}) ${b}`;
    return `(${a}) ${b}-${c}`;
  };

  $: displayValue = formatDisplay(digits);

  const normalizePaste = (raw: string): string => {
    let d = raw.replace(/\D/g, '');
    // If they pasted a US number with a leading 1, drop it.
    if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
    return d.slice(0, MAX_DIGITS);
  };

  const onInput = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const d = normalizePaste(el.value);
    const formatted = formatDisplay(d);
    value = d.length === 0 ? '' : `${COUNTRY_CODE}${d}`;
    // Force the DOM to match the sanitized string. Svelte skips an
    // input-element update when the bound reactive value didn't change
    // (e.g. all-letters input → digits stays ""), which would otherwise
    // leave the rejected characters visible in the field.
    if (el.value !== formatted) el.value = formatted;
  };

  // Reject non-digit keystrokes up front (covers Chrome autofill edge cases
  // and feels snappier than the post-input scrub).
  const onKeydown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.length !== 1) return; // allow Backspace, arrows, Tab, etc.
    if (!/[0-9]/.test(e.key)) e.preventDefault();
  };
</script>

<div class="space-y-1.5">
  <label for={id} class="text-xs font-medium text-text">{label}</label>
  <div
    class="flex items-stretch overflow-hidden rounded-[12px] border border-border bg-surface-elevated focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30"
    class:!border-danger={Boolean(error)}
  >
    <div
      class="flex shrink-0 items-center gap-1.5 border-r border-border bg-bg px-3 text-sm text-text"
      aria-label={COUNTRY_LABEL}
      title={COUNTRY_LABEL}
    >
      <span aria-hidden="true" class="text-base leading-none">🇺🇸</span>
      <span class="font-medium">+1</span>
    </div>
    <input
      {id}
      {required}
      type="tel"
      inputmode="numeric"
      autocomplete="tel-national"
      maxlength={14}
      placeholder="(415) 555-0123"
      value={displayValue}
      on:input={onInput}
      on:keydown={onKeydown}
      on:blur
      on:focus
      class="flex-1 bg-transparent px-3.5 py-2.5 text-sm outline-none"
      aria-invalid={Boolean(error)}
    />
    <!-- Hidden field carries the E.164 value in POST submissions -->
    <input type="hidden" {name} value={value} />
  </div>
  {#if hint && !error}
    <p class="text-[11px] text-muted">{hint}</p>
  {/if}
  {#if error}
    <p class="text-xs text-danger">{error}</p>
  {/if}
</div>
