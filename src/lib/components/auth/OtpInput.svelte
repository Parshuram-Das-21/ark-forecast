<script lang="ts">
  import { tick } from 'svelte';

  export let length = 6;
  export let value = '';
  export let name = 'code';
  export let ariaLabel = 'Verification code';

  let cells: HTMLInputElement[] = [];
  $: chars = value.padEnd(length, ' ').slice(0, length).split('');

  const setAt = async (i: number, ch: string) => {
    const next = chars.slice();
    next[i] = ch || ' ';
    value = next.join('').replace(/ /g, '');
    await tick();
  };

  const handleInput = async (i: number, e: Event) => {
    const el = e.target as HTMLInputElement;
    const raw = el.value.replace(/\D/g, '');
    if (raw.length === 0) {
      await setAt(i, '');
      return;
    }
    if (raw.length === 1) {
      await setAt(i, raw);
      if (i + 1 < length) cells[i + 1]?.focus();
      return;
    }
    // Pasted more than one char — distribute from i.
    const digits = raw.slice(0, length - i).split('');
    let next = value.padEnd(length, ' ').slice(0, length).split('');
    for (let k = 0; k < digits.length; k++) next[i + k] = digits[k];
    value = next.join('').replace(/ /g, '');
    await tick();
    const focusIdx = Math.min(i + digits.length, length - 1);
    cells[focusIdx]?.focus();
    cells[focusIdx]?.select();
  };

  const handleKey = (i: number, e: KeyboardEvent) => {
    if (e.key === 'Backspace') {
      if (!chars[i].trim() && i > 0) {
        e.preventDefault();
        cells[i - 1]?.focus();
        setAt(i - 1, '');
      }
    } else if (e.key === 'ArrowLeft' && i > 0) {
      e.preventDefault();
      cells[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < length - 1) {
      e.preventDefault();
      cells[i + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent) => {
    const text = e.clipboardData?.getData('text') ?? '';
    if (/^\d+$/.test(text)) {
      e.preventDefault();
      value = text.slice(0, length);
      tick().then(() => {
        const idx = Math.min(value.length, length - 1);
        cells[idx]?.focus();
      });
    }
  };
</script>

<input type="hidden" {name} value={value} />
<div class="flex gap-2" aria-label={ariaLabel} on:paste={handlePaste}>
  {#each chars as ch, i}
    <input
      bind:this={cells[i]}
      type="text"
      inputmode="numeric"
      maxlength={1}
      autocomplete={i === 0 ? 'one-time-code' : undefined}
      value={ch.trim()}
      on:input={(e) => handleInput(i, e)}
      on:keydown={(e) => handleKey(i, e)}
      class="h-14 w-12 rounded-[12px] border border-border bg-surface-elevated text-center text-xl font-semibold tracking-widest outline-none ring-accent/30 focus:border-accent focus:ring-2"
      aria-label={`${ariaLabel} digit ${i + 1}`}
    />
  {/each}
</div>
