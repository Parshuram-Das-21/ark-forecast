<script lang="ts">
  import TextField from '$lib/components/auth/TextField.svelte';
  import PasswordField from '$lib/components/auth/PasswordField.svelte';

  export let data: {
    rememberedEmail: string;
    expired: boolean;
    locked: boolean;
    resetOk: boolean;
    invited: boolean;
  };
  export let form: { errors?: Record<string, string>; values?: { email: string } } | null = null;

  let email = form?.values?.email ?? data.rememberedEmail ?? '';
  let password = '';
  let rememberMe = Boolean(data.rememberedEmail);
  $: errors = form?.errors ?? {};
</script>

<svelte:head>
  <title>Platform Admin · Sign in</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="flex min-h-screen flex-col bg-bg">
  <div class="flex flex-1 flex-col lg:flex-row">
    <!-- Left panel — deliberately distinct from the customer login -->
    <aside
      class="relative hidden overflow-hidden p-10 text-white shadow-2xl lg:flex lg:w-[42%] xl:w-2/5"
      style="background: linear-gradient(135deg, var(--admin-panel-from) 20%, var(--admin-panel-to) 100%);"
      aria-hidden="false"
    >
      <!-- Base glowing gradients -->
      <div
        class="pointer-events-none absolute inset-0 opacity-40 mix-blend-overlay"
        style="background-image: radial-gradient(120% 70% at 10% 10%, rgba(255,255,255,0.6), transparent 60%), radial-gradient(80% 60% at 90% 90%, rgba(255,255,255,0.4), transparent 60%);"
      ></div>

      <div class="relative z-10 flex w-full flex-col">
        <div class="flex items-center">
          <img src="/ark-new-dark.svg" alt="ArkForecast" class="h-20 w-auto drop-shadow-xl" />
        </div>
        <div class="mt-14 flex h-full flex-1 flex-col justify-between">
          <div class="flex flex-col justify-center flex-1">
            <p class="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70">ArkForecast</p>
            <h2 class="mt-4 font-display text-3xl font-semibold leading-tight md:text-4xl">
              Platform Admin Operations Console
            </h2>
            <p class="mt-5 max-w-[460px] text-base leading-relaxed text-white/85">
              Approvals, user management, and platform health — restricted to ArkForecast platform administrators.
              This surface is not for customer access.
            </p>
          </div>
        </div>
      </div>
    </aside>

    <!-- Right panel -->
    <main class="flex flex-1 flex-col bg-[#fdfdfd]">
      <div class="flex flex-1 items-center justify-center px-6 py-10 md:px-12">
        <div class="w-full max-w-[480px] mt-20">
          <section>
            <p class="eyebrow text-black/70">Platform Admin</p>
            <h1 class="mt-2 font-display text-3xl font-semibold text-black">Sign in</h1>
            <p class="mt-2 text-sm text-black/70">
              Restricted access. All actions on this surface are audited.
            </p>

            {#if data.expired}
              <p class="mt-5 rounded-[12px] border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-sm font-medium text-[#92400e]" role="status">
                Your admin session expired due to inactivity. Please sign in again.
              </p>
            {/if}
            {#if data.locked}
              <p class="mt-5 rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
                Account locked after too many failed attempts. Please wait 15 minutes or
                <a href="/admin/forgot-password" class="underline">reset your password</a>.
              </p>
            {/if}
            {#if data.resetOk}
              <p class="mt-5 rounded-[12px] border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm font-medium text-[#166534]" role="status">
                Password updated. Please sign in with your new password.
              </p>
            {/if}
            {#if data.invited}
              <p class="mt-5 rounded-[12px] border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm font-medium text-[#166534]" role="status">
                Your admin account is ready. Sign in to continue.
              </p>
            {/if}

            <form method="POST" class="admin-login-form mt-6 space-y-4" novalidate>
              <TextField
                name="email"
                label="Platform-admin email"
                type="email"
                bind:value={email}
                autocomplete="username"
                inputmode="email"
                error={errors.email}
              />
              <PasswordField
                name="password"
                label="Password"
                autocomplete="current-password"
                bind:value={password}
                error={errors.password}
              />

              <div class="flex items-center justify-between pt-1">
                <label class="flex items-center gap-2 text-xs text-black">
                  <input
                    type="checkbox"
                    name="rememberMe"
                    bind:checked={rememberMe}
                    class="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                  />
                  Remember me
                </label>
                <a href="/admin/forgot-password" class="text-xs font-semibold hover:underline" style="color: var(--card-orange);">Forgot password?</a>
              </div>

              <button
                type="submit"
                class="w-full rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:opacity-50"
                style="background: linear-gradient(135deg, var(--admin-panel-from) 20%, var(--admin-panel-to) 100%);"
                disabled={!email || !password}
              >
                Sign in to admin
              </button>

              {#if errors._}
                <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
                  {errors._}
                </p>
              {/if}
            </form>

            <p class="mt-8 text-xs text-black/70">
              Not an ArkForecast platform admin?
              <a href="/login" class="font-semibold" style="color: var(--card-orange);">Customer sign in</a>
            </p>
          </section>
        </div>
      </div>
      <footer class="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-black/70">
        <a href="mailto:platform-support@arkforecast.com" class="hover:text-black">Platform Support</a>
        <span>ArkForecast · Platform Admin Console</span>
      </footer>
    </main>
  </div>
</div>

<style>
  :global(.admin-login-form input:focus) {
    border-color: var(--admin-panel-to) !important;
    --tw-ring-color: color-mix(in srgb, var(--admin-panel-to) 30%, transparent) !important;
  }
</style>
