<script lang="ts">
  import { onMount } from 'svelte';
  import SelectField from '$components/ui/SelectField.svelte';
  import type { AlertPreferenceInput } from '$lib/server/repositories/types';

  type AlertSettingRow = {
    user: string;
    frequency: string;
    windEnabled: boolean;
    windMode: string;
    windValue: string;
    hailEnabled: boolean;
    hailMode: string;
    hailValue: string;
    email: boolean;
    text: boolean;
  };

  const initialRows: AlertSettingRow[] = [
    {
      user: 'User Name 1',
      frequency: 'Weekly',
      windEnabled: true,
      windMode: 'All',
      windValue: '',
      hailEnabled: true,
      hailMode: 'Greater than',
      hailValue: '',
      email: true,
      text: true
    },
    {
      user: 'User Name 2',
      frequency: 'Daily',
      windEnabled: true,
      windMode: 'All',
      windValue: '',
      hailEnabled: false,
      hailMode: 'Greater than',
      hailValue: '',
      email: true,
      text: false
    }
  ];

  const userOptions = ['User Name 1', 'User Name 2', 'User Name 3', 'User Name 4'].map((label) => ({ value: label, label }));
  const frequencyOptions = ['Weekly', 'Daily', 'Monthly'].map((label) => ({ value: label, label }));
  const windModeOptions = ['All', 'Greater than', 'Less than'].map((label) => ({ value: label, label }));
  const hailModeOptions = ['Greater than', 'All', 'Less than'].map((label) => ({ value: label, label }));

  let rows: AlertSettingRow[] = structuredClone(initialRows);
  let saveMessage = '';
  let saveError = '';

  const frequencyToApi: Record<string, 'instant' | 'daily' | 'weekly'> = {
    Weekly: 'weekly',
    Daily: 'daily',
    Monthly: 'weekly'
  };

  const frequencyFromApi: Record<'instant' | 'daily' | 'weekly', string> = {
    instant: 'Weekly',
    daily: 'Daily',
    weekly: 'Weekly'
  };

  const modeToApi: Record<string, 'all' | 'greater_than' | 'less_than'> = {
    All: 'all',
    'Greater than': 'greater_than',
    'Less than': 'less_than'
  };

  const modeFromApi: Record<'all' | 'greater_than' | 'less_than', string> = {
    all: 'All',
    greater_than: 'Greater than',
    less_than: 'Less than'
  };

  onMount(async () => {
    try {
      const response = await fetch('/api/alerts/settings');
      if (!response.ok) {
        return;
      }

      const payload = await response.json();
      if (!payload?.rows?.length) {
        return;
      }

      rows = (payload.rows as AlertPreferenceInput[]).map((row) => ({
        user: row.userName,
        frequency: frequencyFromApi[row.frequency] ?? 'Weekly',
        windEnabled: row.windEnabled,
        windMode: modeFromApi[row.windOperator] ?? 'All',
        windValue: row.windThresholdMph == null ? '' : String(row.windThresholdMph),
        hailEnabled: row.hailEnabled,
        hailMode: modeFromApi[row.hailOperator] ?? 'Greater than',
        hailValue: row.hailThresholdInches == null ? '' : String(row.hailThresholdInches),
        email: row.channelEmail,
        text: row.channelSms
      }));
    } catch {
      // Keep local fallback rows if the API is unavailable.
    }
  });

  function addRow() {
    rows = [
      ...rows,
      {
        user: `User Name ${rows.length + 1}`,
        frequency: 'Weekly',
        windEnabled: true,
        windMode: 'All',
        windValue: '',
        hailEnabled: true,
        hailMode: 'Greater than',
        hailValue: '',
        email: true,
        text: false
      }
    ];
  }

  function resetRows() {
    rows = structuredClone(initialRows);
    saveMessage = '';
    saveError = '';
  }

  async function saveRows() {
    saveMessage = '';
    saveError = '';

    try {
      const response = await fetch('/api/alerts/settings', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          rows: rows.map((row) => ({
            userName: row.user,
            frequency: frequencyToApi[row.frequency] ?? 'weekly',
            channelEmail: row.email,
            channelSms: row.text,
            windEnabled: row.windEnabled,
            windOperator: modeToApi[row.windMode] ?? 'all',
            windThresholdMph: row.windValue === '' ? null : Number(row.windValue),
            hailEnabled: row.hailEnabled,
            hailOperator: modeToApi[row.hailMode] ?? 'greater_than',
            hailThresholdInches: row.hailValue === '' ? null : Number(row.hailValue)
          }))
        })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message ?? 'Unable to save alert settings.');
      }

      saveMessage = 'Alert settings saved.';
    } catch (error) {
      saveError = error instanceof Error ? error.message : 'Unable to save alert settings.';
    }
  }
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Alert Settings</h1>
  </div>

  <section class="alerts-settings-shell overflow-hidden rounded-[12px] border border-border bg-surface">
      <div class="overflow-hidden rounded-[6px] border border-border bg-surface-elevated">
      {#each rows as row, index}
        <div class:section-divider={index > 0} class="px-[16px] py-[22px] sm:px-[22px] sm:py-[26px]">
          <div class="grid gap-x-8 gap-y-5 lg:grid-cols-[1fr_1fr_0.72fr]">
            <div>
              <label for={`user-${index}`} class="alert-settings-label mb-2 block text-[14px] font-medium">Select User</label>
              <SelectField
                id={`user-${index}`}
                bind:value={row.user}
                options={userOptions}
                buttonClass="relative h-[42px] w-full rounded-[8px] border border-border bg-surface px-3.5 pr-10 text-left text-[13px] text-text outline-none"
                menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[8px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
                optionClass="block w-full px-3.5 py-2.5 text-left text-[13px] text-text transition hover:bg-bg"
                selectedOptionClass="bg-bg"
              />
            </div>

            <div>
              <label for={`frequency-${index}`} class="alert-settings-label mb-2 block text-[14px] font-medium">Select Frequency</label>
              <SelectField
                id={`frequency-${index}`}
                bind:value={row.frequency}
                options={frequencyOptions}
                buttonClass="relative h-[42px] w-full rounded-[8px] border border-border bg-surface px-3.5 pr-10 text-left text-[13px] text-text outline-none"
                menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[8px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
                optionClass="block w-full px-3.5 py-2.5 text-left text-[13px] text-text transition hover:bg-bg"
                selectedOptionClass="bg-bg"
              />
            </div>

            <fieldset>
              <legend class="alert-settings-label mb-2 block text-[14px] font-medium">Notification Type</legend>
              <div class="flex h-[42px] items-center gap-6">
                <label class="alert-settings-label inline-flex items-center gap-2.5 text-[14px] font-medium">
                  <input bind:checked={row.email} type="checkbox" class="ui-check h-[22px] w-[22px] rounded-[4px]" />
                  <span>Email</span>
                </label>
                <label class="alert-settings-label inline-flex items-center gap-2.5 text-[14px] font-medium">
                  <input bind:checked={row.text} type="checkbox" class="ui-check h-[22px] w-[22px] rounded-[4px]" />
                  <span>Text</span>
                </label>
              </div>
            </fieldset>
          </div>

          <div class="mt-5 rounded-[8px] bg-bg px-[14px] py-[18px] sm:px-[22px] sm:py-[20px]">
            <div class="space-y-10">
              <div class="grid items-center gap-x-5 gap-y-4 md:grid-cols-[138px_minmax(0,224px)_76px_auto]">
                <label class="alert-settings-label inline-flex items-center gap-2.5 text-[14px] font-medium">
                  <input bind:checked={row.windEnabled} type="checkbox" class="ui-check h-[22px] w-[22px] rounded-[4px]" />
                  <span>Wind</span>
                </label>

                <SelectField
                  bind:value={row.windMode}
                  disabled={!row.windEnabled}
                  options={windModeOptions}
                  buttonClass="relative h-[36px] w-full rounded-[8px] border border-border bg-surface px-3.5 pr-10 text-left text-[13px] text-text outline-none disabled:opacity-50"
                  menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[8px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
                  optionClass="block w-full px-3.5 py-2.5 text-left text-[13px] text-text transition hover:bg-bg"
                  selectedOptionClass="bg-bg"
                />

                <input
                  bind:value={row.windValue}
                  disabled={!row.windEnabled}
                  class="h-[36px] w-full rounded-[8px] border border-border bg-surface px-3 text-[13px] text-text outline-none disabled:opacity-50"
                />

                <span class="alert-settings-label text-[14px] font-semibold">mph</span>
              </div>

              <div class="grid items-center gap-x-5 gap-y-4 md:grid-cols-[138px_minmax(0,224px)_76px_auto]">
                <label class="alert-settings-label inline-flex items-center gap-2.5 text-[14px] font-medium">
                  <input bind:checked={row.hailEnabled} type="checkbox" class="ui-check h-[22px] w-[22px] rounded-[4px]" />
                  <span>Hail</span>
                </label>

                <SelectField
                  bind:value={row.hailMode}
                  disabled={!row.hailEnabled}
                  options={hailModeOptions}
                  buttonClass="relative h-[36px] w-full rounded-[8px] border border-border bg-surface px-3.5 pr-10 text-left text-[13px] text-text outline-none disabled:opacity-50"
                  menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[8px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
                  optionClass="block w-full px-3.5 py-2.5 text-left text-[13px] text-text transition hover:bg-bg"
                  selectedOptionClass="bg-bg"
                />

                <input
                  bind:value={row.hailValue}
                  disabled={!row.hailEnabled}
                  class="h-[36px] w-full rounded-[8px] border border-border bg-surface px-3 text-[13px] text-text outline-none disabled:opacity-50"
                />

                <span class="alert-settings-label text-[14px] font-semibold">size</span>
              </div>
            </div>
          </div>
        </div>
      {/each}

      <div class="section-divider flex items-center px-[16px] py-[18px] sm:px-[22px]">
        <button
          type="button"
          class="inline-flex items-center gap-3 text-[14px] font-semibold text-[#2876f6] transition hover:opacity-90"
          on:click={addRow}
        >
          <span class="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-[#2876f6] text-[28px] leading-none text-white">+</span>
          <span>Add Another User</span>
        </button>
      </div>

      <div class="section-divider px-[16px] py-[22px] sm:px-[22px]">
        <div class="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
          <button
            type="button"
            class="rounded-[8px] bg-[#2876f6] px-[22px] py-[12px] text-[14px] font-semibold text-white transition hover:brightness-95"
            on:click={saveRows}
          >
            Save
          </button>
          <button
            type="button"
            class="rounded-[8px] border-2 border-[#2876f6] bg-surface px-[21px] py-[8px] text-[14px] font-semibold text-[#2876f6] transition hover:bg-[#f5f9ff] dark:hover:bg-[#233044]"
            on:click={resetRows}
          >
            Reset
          </button>
        </div>
        {#if saveMessage}
          <p class="mt-4 text-[14px] font-medium text-[#2876f6]">{saveMessage}</p>
        {/if}
        {#if saveError}
          <p class="mt-4 text-[14px] font-medium text-[#dc2626]">{saveError}</p>
        {/if}
      </div>
      </div>
  </section>
</div>

<style>
  .alert-settings-label {
    color: #000;
  }

  .section-divider {
    border-top: 1px solid var(--color-border);
  }

  .ui-check {
    appearance: none;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    position: relative;
    cursor: pointer;
  }

  .ui-check:checked {
    background: #111;
    border-color: #111;
  }

  .ui-check:checked::after {
    content: '';
    position: absolute;
    left: 6px;
    top: 2px;
    width: 6px;
    height: 11px;
    border: solid #fff;
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
  }

  :global(.dark) .ui-check {
    background: var(--color-surface);
  }

  :global(.dark) .alert-settings-label {
    color: #2876f6;
  }

  :global(.dark) .alerts-settings-shell {
    background: transparent;
    border-color: transparent;
  }

  :global(.dark) .ui-check:checked {
    background: #f8fafc;
    border-color: #f8fafc;
  }

  :global(.dark) .ui-check:checked::after {
    border-color: #111827;
  }
</style>
