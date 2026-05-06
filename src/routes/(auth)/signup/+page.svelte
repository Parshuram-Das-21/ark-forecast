<script lang="ts">
  import TextField from '$lib/components/auth/TextField.svelte';
  import PasswordField from '$lib/components/auth/PasswordField.svelte';
  import PhoneField from '$lib/components/auth/PhoneField.svelte';
  import SelectField from '$lib/components/auth/SelectField.svelte';
  import {
    JOB_ROLES,
    JOB_ROLE_LABELS,
    PORTFOLIO_SIZES,
    PORTFOLIO_SIZE_LABELS
  } from '$lib/auth/validation';
  import { isFreeEmailDomain } from '$lib/auth/domainBlocklist';

  export let form: {
    errors?: Record<string, string>;
    values?: Record<string, string>;
  } | null = null;

  let step = 1;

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

  // Surface server errors exactly once; once the user edits the field,
  // our client validator takes over.
  $: serverErrors = form?.errors ?? {};

  // ---- touch tracking: don't yell at a field the user hasn't reached yet ----
  let touched = {
    firstName: false,
    lastName: false,
    email: false,
    phone: false,
    password: false,
    confirmPassword: false
  };
  const markTouched = (k: keyof typeof touched) => () => (touched = { ...touched, [k]: true });

  // ---- character filters: prevent bad chars from ever landing in the field ----
  const onNameInput = (key: 'firstName' | 'lastName') => (e: Event) => {
    const v = (e.currentTarget as HTMLInputElement).value.replace(/[^\p{L}\s'-]/gu, '');
    if (key === 'firstName') firstName = v;
    else lastName = v;
  };

  // ---- pure validators (same rules the server enforces) ----
  const validateName = (v: string): string | undefined => {
    if (!v.trim()) return 'Required';
    if (v.trim().length > 80) return 'Too long';
    return undefined;
  };

  const validateEmail = (v: string): string | undefined => {
    const e = v.trim().toLowerCase();
    if (!e) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Enter a valid email';
    if (isFreeEmailDomain(e))
      return 'Please use your company email, not a personal address';
    return undefined;
  };

  const validatePhone = (v: string): string | undefined => {
    const p = v.trim();
    if (!p) return 'Phone is required';
    if (!/^\+1\d{10}$/.test(p)) return 'Enter a 10-digit US phone number';
    return undefined;
  };

  const validatePassword = (v: string): string | undefined => {
    if (v.length < 12) return 'Password must be at least 12 characters';
    if (!/[0-9]/.test(v)) return 'Include at least one number';
    if (!/[^A-Za-z0-9]/.test(v)) return 'Include at least one special character';
    return undefined;
  };

  const validateConfirm = (p: string, c: string): string | undefined => {
    if (!c) return undefined; // don't nag while empty
    if (p !== c) return 'Passwords do not match';
    return undefined;
  };

  // ---- live per-field state ----
  $: firstNameErr = validateName(firstName);
  $: lastNameErr = validateName(lastName);
  $: emailErr = validateEmail(email);
  $: phoneErr = validatePhone(phone);
  $: passwordErr = validatePassword(password);
  $: confirmErr = validateConfirm(password, confirmPassword);

  // Reveal an error when the user has either typed something in the field
  // OR moved away from it. Empty-and-untouched → no error (avoids nagging
  // before they've even tried). Server errors always win.
  $: fieldHasContent = {
    firstName: firstName.length > 0,
    lastName: lastName.length > 0,
    email: email.length > 0,
    phone: phone.length > 0,
    password: password.length > 0,
    confirmPassword: confirmPassword.length > 0
  };

  $: firstNameShown = serverErrors.firstName ?? ((touched.firstName || fieldHasContent.firstName) ? firstNameErr : undefined);
  $: lastNameShown = serverErrors.lastName ?? ((touched.lastName || fieldHasContent.lastName) ? lastNameErr : undefined);
  $: emailShown = serverErrors.email ?? ((touched.email || fieldHasContent.email) ? emailErr : undefined);
  $: phoneShown = serverErrors.phone ?? ((touched.phone || fieldHasContent.phone) ? phoneErr : undefined);
  // Password field owns the rules-checklist below instead of a single error string.
  $: confirmShown = serverErrors.confirmPassword ?? ((touched.confirmPassword || fieldHasContent.confirmPassword) ? confirmErr : undefined);

  // Live password-rules checklist.
  $: passwordRules = [
    { met: password.length >= 12, label: 'At least 12 characters' },
    { met: /[0-9]/.test(password), label: 'At least one number' },
    { met: /[^A-Za-z0-9]/.test(password), label: 'At least one special character' }
  ];

  // Continue is gated by the *actual* validity, not by touch state.
  $: step1Ready = Boolean(
    !firstNameErr &&
      !lastNameErr &&
      !emailErr &&
      !phoneErr &&
      !passwordErr &&
      confirmPassword.length > 0 &&
      password === confirmPassword
  );

  const goStep2 = () => {
    if (step1Ready) {
      step = 2;
    } else {
      // Light up every step-1 field that's still broken.
      touched = {
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        password: true,
        confirmPassword: true
      };
    }
  };

  $: step2Ready = Boolean(acceptedTerms && companyName.trim() && jobRole && portfolioSize);

  const jobRoleOptions = JOB_ROLES.map((v) => ({ value: v, label: JOB_ROLE_LABELS[v] }));
  const portfolioOptions = PORTFOLIO_SIZES.map((v) => ({ value: v, label: PORTFOLIO_SIZE_LABELS[v] }));
</script>

<svelte:head>
  <title>Create account · ArkForecast</title>
</svelte:head>

<section>
  <p class="eyebrow text-text/70">Create account</p>
  <h1 class="mt-2 font-display text-3xl font-semibold text-text">Request access to ArkForecast</h1>
  <p class="mt-2 text-sm text-text/70">
    Step {step} of 2 · {step === 1 ? 'About you' : 'About your portfolio'}
  </p>

  <div class="mt-4 flex gap-1.5" aria-hidden="true">
    <span class={`h-1 flex-1 rounded-full ${step >= 1 ? 'bg-accent' : 'bg-border'}`}></span>
    <span class={`h-1 flex-1 rounded-full ${step >= 2 ? 'bg-accent' : 'bg-border'}`}></span>
  </div>

  <form method="POST" class="mt-6 space-y-4" novalidate>
    {#if step === 1}
      <div class="grid gap-4 sm:grid-cols-2">
        <TextField
          name="firstName"
          label="First name"
          bind:value={firstName}
          autocomplete="given-name"
          error={firstNameShown}
          on:input={onNameInput('firstName')}
          on:blur={markTouched('firstName')}
        />
        <TextField
          name="lastName"
          label="Last name"
          bind:value={lastName}
          autocomplete="family-name"
          error={lastNameShown}
          on:input={onNameInput('lastName')}
          on:blur={markTouched('lastName')}
        />
      </div>
      <TextField
        name="email"
        label="Work email"
        type="email"
        bind:value={email}
        autocomplete="email"
        hint="Use your company email, not a personal address"
        error={emailShown}
        inputmode="email"
        on:blur={markTouched('email')}
      />
      <PhoneField
        name="phone"
        label="Phone number"
        bind:value={phone}
        hint="US numbers only · we'll send alerts to this line"
        error={phoneShown}
        on:blur={markTouched('phone')}
      />
      <div class="space-y-2">
        <PasswordField
          name="password"
          label="Password"
          autocomplete="new-password"
          bind:value={password}
          showStrength
          on:blur={markTouched('password')}
        />
        <ul class="ml-1 space-y-1 text-[11px]">
          {#each passwordRules as rule}
            <li class="flex items-center gap-1.5">
              <span class={rule.met ? 'text-success' : 'text-muted'} aria-hidden="true">
                {#if rule.met}
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                {:else}
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"></circle></svg>
                {/if}
              </span>
              <span class={rule.met ? 'text-text' : 'text-text/70'}>{rule.label}</span>
            </li>
          {/each}
        </ul>
      </div>
      <PasswordField
        name="confirmPassword"
        label="Confirm password"
        autocomplete="new-password"
        bind:value={confirmPassword}
        error={confirmShown}
        on:blur={markTouched('confirmPassword')}
      />

      <button
        type="button"
        on:click={goStep2}
        disabled={!step1Ready}
        class="mt-2 w-full rounded-full px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        style="background: linear-gradient(135deg, var(--auth-panel-from), var(--auth-panel-via));"
      >
        Continue
      </button>
    {:else}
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
        error={serverErrors.companyName}
      />
      <SelectField
        name="jobRole"
        label="Job title / role"
        options={jobRoleOptions}
        bind:value={jobRole}
        error={serverErrors.jobRole}
      />
      <SelectField
        name="portfolioSize"
        label="Portfolio size"
        options={portfolioOptions}
        bind:value={portfolioSize}
        error={serverErrors.portfolioSize}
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
      {#if serverErrors.acceptedTerms}
        <p class="text-xs text-danger">{serverErrors.acceptedTerms}</p>
      {/if}

      <div class="flex gap-3">
        <button
          type="button"
          on:click={() => (step = 1)}
          class="flex-1 rounded-full border border-border bg-white px-5 py-3 text-sm font-semibold text-text"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={!step2Ready}
          class="flex-[2] rounded-full px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          style="background: linear-gradient(135deg, var(--auth-panel-from), var(--auth-panel-via));"
        >
          Create account
        </button>
      </div>
    {/if}

    {#if serverErrors._}
      <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger">
        {serverErrors._}
      </p>
    {/if}
  </form>

  <p class="mt-6 text-sm text-text">
    Already have an account?
    <a href="/login" class="font-semibold text-accent">Sign in</a>
  </p>
</section>
