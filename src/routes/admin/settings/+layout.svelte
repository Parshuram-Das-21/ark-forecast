<script lang="ts">
  import { page } from '$app/stores';

  // Terms tab intentionally hidden: ArkForecast has no public ToS yet, so the
  // bump/re-accept flow would have nothing to consent to. Route + service stay
  // in-tree — re-add `{ href: '/admin/settings/tos', label: 'Terms' }` once a
  // published ToS exists, and flip TERMS_ENFORCEMENT_ENABLED in hooks.server.ts.
  const TABS = [
    { href: '/admin/settings/admins', label: 'Admins' },
    { href: '/admin/settings/domains', label: 'Domains' }
  ];
</script>

<div class="space-y-6">
  <header>
    <h1 class="font-display text-2xl font-semibold text-text">Settings</h1>
    <p class="mt-1 text-sm text-muted">
      Platform-wide configuration. Every change is written to the audit log.
    </p>
  </header>

  <nav class="border-b border-border">
    <ul class="-mb-px flex gap-1 text-sm">
      {#each TABS as tab}
        {@const active = $page.url.pathname.startsWith(tab.href)}
        <li>
          <a
            href={tab.href}
            class={`inline-block border-b-2 px-4 py-2 font-medium transition-colors ${
              active
                ? 'border-[#1b1a3a] text-text'
                : 'border-transparent text-muted hover:text-text'
            }`}
          >
            {tab.label}
          </a>
        </li>
      {/each}
    </ul>
  </nav>

  <section>
    <slot />
  </section>
</div>
