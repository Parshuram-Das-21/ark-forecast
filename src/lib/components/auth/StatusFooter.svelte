<script lang="ts">
  import { onDestroy, onMount } from 'svelte';

  type StatusState = 'operational' | 'degraded' | 'down' | 'unknown';

  let state: StatusState = 'unknown';
  let label = 'System status';
  let timer: ReturnType<typeof setInterval> | null = null;

  const dotColor = {
    operational: 'bg-success',
    degraded: 'bg-warning',
    down: 'bg-danger',
    unknown: 'bg-muted'
  } as const;

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/system/status', { credentials: 'same-origin' });
      if (!res.ok) throw new Error('bad status');
      const data = (await res.json()) as { state: StatusState; label?: string };
      state = data.state;
      label = data.label ?? 'All systems operational';
    } catch {
      state = 'unknown';
      label = 'Status unavailable';
    }
  };

  onMount(() => {
    void fetchStatus();
    timer = setInterval(fetchStatus, 60_000);
  });

  onDestroy(() => {
    if (timer) clearInterval(timer);
  });
</script>

<footer class="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-muted">
  <div class="flex items-center gap-4">
    <a href="/help" class="hover:text-text">Help Center</a>
    <a href="mailto:support@arkforecast.com" class="hover:text-text">Contact Support</a>
  </div>
  <a href="/status" class="flex items-center gap-2 hover:text-text" aria-live="polite">
    <span class={`inline-block h-2 w-2 rounded-full ${dotColor[state]}`} aria-hidden="true"></span>
    <span>{label}</span>
  </a>
</footer>
