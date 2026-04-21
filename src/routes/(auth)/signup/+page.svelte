<script lang="ts">
  import TextField from '$lib/components/auth/TextField.svelte';
  import PasswordField from '$lib/components/auth/PasswordField.svelte';
  import SelectField from '$lib/components/auth/SelectField.svelte';
  import {
    JOB_ROLES,
    JOB_ROLE_LABELS,
    PORTFOLIO_SIZES,
    PORTFOLIO_SIZE_LABELS
  } from '$lib/auth/validation';

  export let form: {
    errors?: Record<string, string>;
    values?: Record<string, string>;
  } | null = null;

  let step = 1;

  // Pre-fill from server round-trip on error.
  let firstName = form?.values?.firstName ?? '';
  let lastName = form?.values?.lastName ?? '';
  let email = form?.values?.email ?? '';
  let phone = form?.values?.phone ?? '';
  let password = '';
  let confirmPassword = '';
  let companyName = form?.values?.companyName ?? '';
  let jobRole = form?.values?.jobRole ?? '';
  let portfolioSize = form?.values?.portfolioSize ?? '';
  let acceptedTerms = false;

  $: errors = form?.errors ?? {};

  $: step1Ready = Boolean(
    firstName.trim() &&
      lastName.trim() &&
      email.trim() &&
      phone.trim() &&
      password.length >= 12 &&
      password === confirmPassword
  );

  const goStep2 = () => {
    if (step1Ready) step = 2;
  };

  const jobRoleOptions = JOB_ROLES.map((v) => ({ value: v, label: JOB_ROLE_LABELS[v] }));
  const portfolioOptions = PORTFOLIO_SIZES.map((v) => ({ value: v, label: PORTFOLIO_SIZE_LABELS[v] }));
</script>

<svelte:head>
  <title>Create account · ArkForecast</title>
</svelte:head>

<section>
  <p class="eyebrow">Create account</p>
  <h1 class="mt-2 font-display text-3xl font-semibold text-text">Request access to ArkForecast</h1>
  <p class="mt-2 text-sm text-muted">
    Step {step} of 2 · {step === 1 ? 'About you' : 'About your portfolio'}
  </p>

  <div class="mt-4 flex gap-1.5" aria-hidden="true">
    <span class={`h-1 flex-1 rounded-full ${step >= 1 ? 'bg-accent' : 'bg-border'}`}></span>
    <span class={`h-1 flex-1 rounded-full ${step >= 2 ? 'bg-accent' : 'bg-border'}`}></span>
  </div>

  <form method="POST" class="mt-6 space-y-4" novalidate>
    <!-- Hidden duplicates preserve all fields across the 2-step toggle -->
    {#if step === 1}
      <div class="grid gap-4 sm:grid-cols-2">
        <TextField
          name="firstName"
          label="First name"
          bind:value={firstName}
          autocomplete="given-name"
          error={errors.firstName}
        />
        <TextField
          name="lastName"
          label="Last name"
          bind:value={lastName}
          autocomplete="family-name"
          error={errors.lastName}
        />
      </div>
      <TextField
        name="email"
        label="Work email"
        type="email"
        bind:value={email}
        autocomplete="email"
        hint="Use your company email, not a personal address"
        error={errors.email}
        inputmode="email"
      />
      <TextField
        name="phone"
        label="Phone number"
        type="tel"
        bind:value={phone}
        autocomplete="tel"
        hint="Include country code, e.g. +14155550123"
        error={errors.phone}
        inputmode="tel"
      />
      <PasswordField
        name="password"
        label="Password"
        autocomplete="new-password"
        bind:value={password}
        error={errors.password}
        showStrength
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm password"
        autocomplete="new-password"
        bind:value={confirmPassword}
        error={errors.confirmPassword}
      />

      <button
        type="button"
        on:click={goStep2}
        disabled={!step1Ready}
        class="mt-2 w-full rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        Continue
      </button>
    {:else}
      <!-- Step 1 values preserved as hidden inputs -->
      <input type="hidden" name="firstName" value={firstName} />
      <input type="hidden" name="lastName" value={lastName} />
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="phone" value={phone} />
      <input type="hidden" name="password" value={password} />
      <input type="hidden" name="confirmPassword" value={confirmPassword} />

      <TextField
        name="companyName"
        label="Company name"
        bind:value={companyName}
        autocomplete="organization"
        error={errors.companyName}
      />
      <SelectField
        name="jobRole"
        label="Job title / role"
        options={jobRoleOptions}
        bind:value={jobRole}
        error={errors.jobRole}
      />
      <SelectField
        name="portfolioSize"
        label="Portfolio size"
        options={portfolioOptions}
        bind:value={portfolioSize}
        error={errors.portfolioSize}
      />

      <label class="flex items-start gap-3 rounded-[12px] border border-border bg-surface-elevated p-3 text-sm">
        <input
          type="checkbox"
          name="acceptedTerms"
          bind:checked={acceptedTerms}
          class="mt-0.5 h-4 w-4 rounded border-border text-accent focus:ring-accent"
        />
        <span class="text-text">
          I agree to the
          <a href="/terms" class="font-semibold text-accent">Terms of Service</a>
          and
          <a href="/privacy" class="font-semibold text-accent">Privacy Policy</a>.
        </span>
      </label>
      {#if errors.acceptedTerms}
        <p class="text-xs text-danger">{errors.acceptedTerms}</p>
      {/if}

      <div class="flex gap-3">
        <button
          type="button"
          on:click={() => (step = 1)}
          class="flex-1 rounded-full border border-border px-5 py-3 text-sm font-semibold text-text"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={!acceptedTerms || !companyName.trim() || !jobRole || !portfolioSize}
          class="flex-[2] rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Create account
        </button>
      </div>
    {/if}

    {#if errors._}
      <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger">
        {errors._}
      </p>
    {/if}
  </form>

  <p class="mt-6 text-sm text-muted">
    Already have an account?
    <a href="/login" class="font-semibold text-accent">Sign in</a>
  </p>
</section>
