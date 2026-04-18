<script lang="ts">
  import { goto } from '$app/navigation';

  let sendConfirmation = true;
  let firstName = '';
  let lastName = '';
  let password = '';
  let confirmPassword = '';
  let email = '';
  let phone = '';
  let phoneCountry = 'US';
  let phoneCountryMenuOpen = false;
  let saveError = '';
  let isSaving = false;

  const phoneCountryOptions = [
    { value: 'US', label: 'United States', dialCode: '+1' },
    { value: 'CA', label: 'Canada', dialCode: '+1' }
  ];

  $: selectedPhoneCountry =
    phoneCountryOptions.find((option) => option.value === phoneCountry) ?? phoneCountryOptions[0];

  $: passwordSuggestion = getPasswordSuggestion(password);

  function sanitizeName(value: string) {
    return value.replace(/[^a-zA-Z\s'.-]/g, '').replace(/\s{2,}/g, ' ');
  }

  function sanitizePhone(value: string) {
    return value.replace(/\D/g, '').slice(0, 10);
  }

  function sanitizeEmail(value: string) {
    return value.trim().toLowerCase();
  }

  function formatPhoneForSave(rawPhone: string) {
    const trimmed = rawPhone.trim();

    if (!trimmed) return trimmed;
    if (trimmed.startsWith('+')) return trimmed;

    return `${selectedPhoneCountry.dialCode} ${trimmed}`;
  }

  function handleFirstNameInput(event: Event) {
    firstName = sanitizeName((event.currentTarget as HTMLInputElement).value);
  }

  function handleLastNameInput(event: Event) {
    lastName = sanitizeName((event.currentTarget as HTMLInputElement).value);
  }

  function handlePhoneInput(event: Event) {
    phone = sanitizePhone((event.currentTarget as HTMLInputElement).value);
  }

  function handleEmailInput(event: Event) {
    email = sanitizeEmail((event.currentTarget as HTMLInputElement).value);
  }

  function selectPhoneCountry(value: string) {
    phoneCountry = value;
    phoneCountryMenuOpen = false;
  }

  function closePhoneCountryMenu() {
    phoneCountryMenuOpen = false;
  }

  function getPasswordSuggestion(value: string) {
    if (!value) {
      return {
        text: 'Use 8+ characters with uppercase, lowercase, number, and special character.',
        tone: 'muted'
      };
    }

    const checks = [
      value.length >= 8,
      /[A-Z]/.test(value),
      /[a-z]/.test(value),
      /\d/.test(value),
      /[^A-Za-z0-9]/.test(value)
    ];

    const passed = checks.filter(Boolean).length;

    if (passed === checks.length) {
      return {
        text: 'Strong password.',
        tone: 'success'
      };
    }

    return {
      text: 'Add uppercase, lowercase, number, and special character for a strong password.',
      tone: 'warning'
    };
  }

  function isStrongPassword(value: string) {
    return (
      value.length >= 8 &&
      /[A-Z]/.test(value) &&
      /[a-z]/.test(value) &&
      /\d/.test(value) &&
      /[^A-Za-z0-9]/.test(value)
    );
  }

  async function saveUser() {
    saveError = '';

    firstName = sanitizeName(firstName).trim();
    lastName = sanitizeName(lastName).trim();
    email = sanitizeEmail(email);
    phone = sanitizePhone(phone);

    if (!firstName || !email || !phone || !password || !confirmPassword) {
      saveError = 'Please fill in all required fields.';
      return;
    }

    if (!/^[a-zA-Z\s'.-]+$/.test(firstName)) {
      saveError = 'First name should only contain letters.';
      return;
    }

    if (lastName && !/^[a-zA-Z\s'.-]+$/.test(lastName)) {
      saveError = 'Last name should only contain letters.';
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      saveError = 'Please enter a valid email address.';
      return;
    }

    if (phone.length !== 10) {
      saveError = 'Phone number must be exactly 10 digits.';
      return;
    }

    if (!isStrongPassword(password)) {
      saveError = 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.';
      return;
    }

    if (password !== confirmPassword) {
      saveError = 'Password and confirm password must match.';
      return;
    }

    isSaving = true;

    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          firstName,
          lastName: lastName || null,
          email,
          phone: formatPhoneForSave(phone),
          password,
          sendConfirmation
        })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message ?? 'Unable to save user.');
      }

      await goto('/users/list');
    } catch (error) {
      saveError = error instanceof Error ? error.message : 'Unable to save user.';
    } finally {
      isSaving = false;
    }
  }
</script>

<svelte:window on:click={closePhoneCountryMenu} />

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Add User</h1>
  </div>

  <section class="rounded-[8px] border border-border bg-surface px-[18px] pb-[20px] pt-[22px] shadow-[0_1px_3px_rgba(16,24,40,0.04)] sm:px-[24px] sm:pb-[24px] sm:pt-[26px]">
    <div>
      <div class="user-form-panel px-0 pb-[8px] pt-[4px] sm:pb-[12px] sm:pt-[8px]">
        <form class="grid gap-x-[24px] gap-y-[18px] md:grid-cols-2 lg:gap-x-[52px] lg:gap-y-[22px]">
          <div>
            <label for="user-first-name" class="mb-[12px] block text-[15px] font-medium text-text">First Name*</label>
            <input id="user-first-name" bind:value={firstName} class="field-input" on:input={handleFirstNameInput} />
          </div>

          <div>
            <label for="user-last-name" class="mb-[12px] block text-[15px] font-medium text-text">Last Name</label>
            <input id="user-last-name" bind:value={lastName} class="field-input" on:input={handleLastNameInput} />
          </div>

          <div>
            <label for="user-password" class="mb-[12px] block text-[15px] font-medium text-text">Password*</label>
            <input id="user-password" bind:value={password} type="password" class="field-input" />
            <p class:text-emerald-600={passwordSuggestion.tone === 'success'} class:text-amber-600={passwordSuggestion.tone === 'warning'} class="mt-[8px] text-[13px] text-muted">
              {passwordSuggestion.text}
            </p>
          </div>

          <div>
            <label for="user-confirm-password" class="mb-[12px] block text-[15px] font-medium text-text">Confirm Password*</label>
            <input id="user-confirm-password" bind:value={confirmPassword} type="password" class="field-input" />
          </div>

          <div>
            <label for="user-email" class="mb-[12px] block text-[15px] font-medium text-text">Email*</label>
            <input id="user-email" bind:value={email} type="email" class="field-input" on:input={handleEmailInput} />
          </div>

          <div>
            <label for="user-phone" class="mb-[12px] block text-[15px] font-medium text-text">Phone*</label>
            <div class="phone-field-wrap">
              <div class="country-select-wrap" role="presentation" on:click|stopPropagation>
                <button
                  type="button"
                  class="country-trigger"
                  aria-haspopup="listbox"
                  aria-expanded={phoneCountryMenuOpen}
                  aria-label="Select phone country"
                  on:click={() => (phoneCountryMenuOpen = !phoneCountryMenuOpen)}
                >
                  <span class={`country-flag country-flag--${phoneCountry.toLowerCase()}`} aria-hidden="true"></span>
                  <svg viewBox="0 0 16 16" class="country-caret h-[16px] w-[16px] fill-none stroke-current stroke-[2]">
                    <path d="m3 6 5 5 5-5"></path>
                  </svg>
                </button>

                {#if phoneCountryMenuOpen}
                  <div class="country-menu" role="listbox" aria-label="Phone country options">
                    {#each phoneCountryOptions as option}
                      <button
                        type="button"
                        class:country-menu-item--active={option.value === phoneCountry}
                        class="country-menu-item"
                        role="option"
                        aria-selected={option.value === phoneCountry}
                        on:click={() => selectPhoneCountry(option.value)}
                      >
                        <span class={`country-flag country-flag--${option.value.toLowerCase()}`} aria-hidden="true"></span>
                        <span>{option.label}</span>
                      </button>
                    {/each}
                  </div>
                {/if}
              </div>

              <input
                id="user-phone"
                bind:value={phone}
                inputmode="tel"
                autocomplete="tel"
                maxlength="10"
                class="field-input phone-number-input"
                placeholder="Enter phone number"
                on:input={handlePhoneInput}
              />
            </div>
          </div>

          <label class="confirmation-toggle mt-[8px] flex cursor-pointer items-center gap-[16px] text-[15px] font-medium text-text md:col-span-2">
            <input
              bind:checked={sendConfirmation}
              type="checkbox"
              aria-label="Send account setup confirmation"
              class="confirmation-checkbox"
            />
            <span>Send Account Setup Confirmation</span>
          </label>

          <div class="mt-[18px] flex flex-col gap-[14px] md:col-span-2 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={isSaving}
              on:click={saveUser}
              class="inline-flex h-[54px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] text-[15px] font-semibold text-white shadow-[0_10px_24px_rgba(40,118,246,0.18)] sm:w-auto sm:min-w-[154px]"
            >
              Save User
            </button>
            <a
              href="/users/list"
              class="inline-flex h-[54px] w-full items-center justify-center rounded-[12px] border-[3px] border-[#2876f6] bg-transparent px-7 text-[15px] font-semibold text-[#2876f6] sm:w-auto sm:min-w-[122px]"
            >
              Cancel
            </a>
          </div>

          {#if saveError}
            <p class="text-[14px] font-medium text-[#dc2626] md:col-span-2">{saveError}</p>
          {/if}
        </form>
      </div>
    </div>
  </section>
</div>

<style>
  .user-form-panel {
    border-color: var(--color-border);
    background: color-mix(in srgb, var(--color-surface-elevated) 88%, white 12%);
  }

  .field-input {
    height: 54px;
    width: 100%;
    border-radius: 12px;
    border: 1px solid var(--color-border);
    background: color-mix(in srgb, var(--color-surface-elevated) 94%, white 6%);
    padding: 0 18px;
    font-size: 15px;
    color: var(--color-text);
    outline: none;
  }

  .field-input::placeholder {
    color: var(--color-muted);
  }

  .phone-field-wrap {
    position: relative;
  }

  .country-select-wrap {
    position: absolute;
    left: 12px;
    top: 50%;
    z-index: 2;
    width: 64px;
    transform: translateY(-50%);
  }

  .country-trigger {
    height: 36px;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    border: 0;
    background: transparent;
    padding: 0 18px 0 0;
  }

  .country-caret {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    color: var(--color-muted);
    pointer-events: none;
  }

  .country-flag {
    display: inline-block;
    width: 30px;
    height: 20px;
    border-radius: 2px;
    box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.12);
    overflow: hidden;
    flex: 0 0 auto;
  }

  .country-flag--us {
    position: relative;
    background:
      linear-gradient(
        to bottom,
        #b22234 0 14.28%,
        #ffffff 14.28% 28.56%,
        #b22234 28.56% 42.84%,
        #ffffff 42.84% 57.12%,
        #b22234 57.12% 71.4%,
        #ffffff 71.4% 85.68%,
        #b22234 85.68% 100%
      );
  }

  .country-flag--us::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    width: 13px;
    height: 11px;
    background:
      radial-gradient(circle at 2px 2px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 5px 2px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 8px 2px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 11px 2px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 3.5px 4.5px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 6.5px 4.5px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 9.5px 4.5px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 2px 7px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 5px 7px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 8px 7px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 11px 7px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 3.5px 9.5px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 6.5px 9.5px, #fff 0 0.75px, transparent 0.85px),
      radial-gradient(circle at 9.5px 9.5px, #fff 0 0.75px, transparent 0.85px),
      #3c3b6e;
    border-top-left-radius: 2px;
  }

  .country-flag--ca {
    position: relative;
    background: linear-gradient(to right, #d52b1e 0 25%, #ffffff 25% 75%, #d52b1e 75% 100%);
  }

  .country-flag--ca::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 46%;
    width: 8px;
    height: 10px;
    transform: translate(-50%, -50%);
    background: #d52b1e;
    clip-path: polygon(
      50% 0%,
      61% 14%,
      79% 10%,
      72% 28%,
      100% 34%,
      78% 49%,
      84% 71%,
      58% 63%,
      50% 100%,
      42% 63%,
      16% 71%,
      22% 49%,
      0% 34%,
      28% 28%,
      21% 10%,
      39% 14%
    );
  }

  .country-flag--ca::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 3px;
    width: 2px;
    height: 5px;
    transform: translateX(-50%);
    background: #d52b1e;
  }

  .country-menu {
    position: absolute;
    left: 0;
    top: calc(100% + 6px);
    z-index: 12;
    min-width: 176px;
    border-radius: 12px;
    border: 1px solid var(--color-border);
    background: color-mix(in srgb, var(--color-surface-elevated) 98%, white 2%);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
    overflow: hidden;
  }

  .country-menu-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 14px;
    text-align: left;
    font-size: 14px;
    color: var(--color-text);
    background: transparent;
  }

  .country-menu-item:hover,
  .country-menu-item--active {
    background: color-mix(in srgb, #2876f6 10%, var(--color-surface-elevated) 90%);
  }

  .phone-number-input {
    padding-left: 84px;
  }

  .confirmation-checkbox {
    appearance: none;
    -webkit-appearance: none;
    flex: 0 0 26px;
    height: 26px;
    width: 26px;
    position: relative;
    overflow: hidden;
    box-sizing: border-box;
    border-radius: 4px;
    border: 1px solid #cfd6e3;
    background: #fff;
    display: inline-grid;
    place-items: center;
    margin: 0;
    cursor: pointer;
    transition:
      border-color 0.12s ease,
      box-shadow 0.12s ease;
  }

  .confirmation-checkbox::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: 6px;
    height: 10px;
    border-right: 2px solid #fff;
    border-bottom: 2px solid #fff;
    transform: translate(-50%, -58%) rotate(45deg) scale(0.72);
    transform-origin: center;
    opacity: 0;
    transition:
      opacity 0.16s ease,
      transform 0.16s ease;
  }

  .confirmation-checkbox:checked {
    border-color: #000 !important;
    background-color: #000 !important;
    box-shadow: none;
  }

  .confirmation-checkbox:checked::after {
    opacity: 1;
    transform: translate(-50%, -58%) rotate(45deg) scale(1);
  }

  .confirmation-checkbox:focus-visible {
    outline: 2px solid rgba(40, 118, 246, 0.35);
    outline-offset: 2px;
  }

  .confirmation-toggle {
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }

  .confirmation-toggle:active .confirmation-checkbox,
  .confirmation-toggle:hover .confirmation-checkbox:checked {
    border-color: #000 !important;
    background-color: #000 !important;
  }

  .confirmation-toggle:active .confirmation-checkbox::after,
  .confirmation-toggle:hover .confirmation-checkbox:checked::after {
    opacity: 1;
    transform: translate(-50%, -58%) rotate(45deg) scale(1);
  }

  :global(.dark) .user-form-panel {
    background: #283345;
  }

  :global(.dark) .field-input {
    background: #2d384b;
  }

  :global(.dark) .country-menu {
    background: #2d384b;
  }

  :global(.dark) .confirmation-checkbox {
    background: #fff;
  }
  @media (max-width: 640px) {
    .country-select-wrap {
      left: 10px;
      width: 60px;
    }

    .phone-number-input {
      padding-left: 80px;
    }
  }
</style>
