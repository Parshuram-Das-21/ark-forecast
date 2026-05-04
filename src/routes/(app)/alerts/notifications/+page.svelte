<script lang="ts">
  import SelectField from '$components/ui/SelectField.svelte';
  import type { AlertRecord } from '$types/domain';

  let { data } = $props();

  type NotificationRow = {
    id: string;
    alert: string;
    details: string;
    typeLabel: string;
    typeValue: string;
    property: string;
    propertyId: string;
    city: string;
    date: string;
    occurredAt: string;
    icon: AlertRecord['type'];
    severity: AlertRecord['severity'];
    severityProbability: number | null;
    impactSignificance: number | null;
  };

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
      .format(new Date(value))
      .replace(',', '');

  const sentenceCase = (value: string) =>
    value
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (character) => character.toUpperCase());

  const normalizeTypeLabel = (alert: AlertRecord) => alert.summary.split('.')[0].trim() || `${sentenceCase(alert.type)} Alert`;
  const previewAlert = (text: string) => {
    const words = text.trim().split(/\s+/);
    if (words.length <= 6) return text;
    return `${words.slice(0, 6).join(' ')}...`;
  };

  const alerts = $state.snapshot((data.alerts ?? []) as AlertRecord[]);
  const notificationRows: NotificationRow[] = alerts.map((alert) => ({
    id: alert.id,
    alert: alert.summary,
    details: alert.summary,
    typeLabel: normalizeTypeLabel(alert),
    typeValue: normalizeTypeLabel(alert),
    property: alert.propertyName,
    propertyId: alert.propertyId,
    city: alert.city ?? '',
    date: formatDate(alert.occurredAt),
    occurredAt: alert.occurredAt,
    icon: alert.type,
    severity: alert.severity,
    severityProbability: alert.severityProbability ?? null,
    impactSignificance: alert.impactSignificance ?? null
  }));

  let propertyFilter = $state('');
  let alertFilter = $state('');
  let currentPage = $state(1);
  let openPopoverId = $state('');
  let lastFilterSignature = $state('');
  let activePopoverElement = $state<HTMLDivElement | null>(null);
  const rowsPerPage = 15;

  const propertyOptions = [...new Set(notificationRows.map((row) => row.property))]
    .sort((left, right) => left.localeCompare(right))
    .map((label) => ({ value: label, label }));

  const alertOptions = $derived.by(() => {
    const labels = notificationRows
      .filter((row) => !propertyFilter || row.property === propertyFilter)
      .map((row) => row.typeLabel);

    return [...new Set(labels)]
      .sort((left, right) => left.localeCompare(right))
      .map((label) => ({ value: label, label }));
  });

  const severityRank: Record<AlertRecord['severity'], number> = {
    Critical: 4,
    High: 3,
    Moderate: 2,
    Low: 1
  };

  const filteredRows = $derived.by(() =>
    notificationRows
      .filter((row) => {
        const propertyOk = !propertyFilter || row.property === propertyFilter;
        const alertOk = !alertFilter || row.typeValue === alertFilter;
        return propertyOk && alertOk;
      })
      .sort((left, right) => {
        const severityDelta = severityRank[right.severity] - severityRank[left.severity];
        if (severityDelta !== 0) return severityDelta;
        return new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime();
      })
  );

  const totalRows = $derived(filteredRows.length);
  const totalPages = $derived(Math.max(1, Math.ceil(totalRows / rowsPerPage)));
  const startIndex = $derived(totalRows === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1);
  const endIndex = $derived(Math.min(currentPage * rowsPerPage, totalRows));
  const paginatedRows = $derived(filteredRows.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage));

  const resetFilters = () => {
    propertyFilter = '';
    alertFilter = '';
    currentPage = 1;
    openPopoverId = '';
  };

  const togglePopover = (id: string) => {
    openPopoverId = openPopoverId === id ? '' : id;
  };

  const shouldOpenAbove = (index: number, total: number) => index >= total - 2;

  $effect(() => {
    const filterSignature = `${propertyFilter}__${alertFilter}`;
    if (filterSignature !== lastFilterSignature) {
      lastFilterSignature = filterSignature;
      currentPage = 1;
      openPopoverId = '';
    }
  });

  $effect(() => {
    if (alertFilter && !alertOptions.some((option) => option.value === alertFilter)) {
      alertFilter = '';
    }
  });

  $effect(() => {
    currentPage = Math.min(currentPage, totalPages);
  });

  $effect(() => {
    if (!openPopoverId) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (activePopoverElement && activePopoverElement.contains(target)) return;
      if (target instanceof Element && target.closest('[data-notification-popover-trigger="true"]')) return;
      openPopoverId = '';
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        openPopoverId = '';
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  });
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Notifications</h1>
  </div>

  <section class="notifications-shell overflow-hidden rounded-[12px] border border-border bg-surface">
    <div class="notifications-panel overflow-hidden rounded-[8px] border border-border bg-surface-elevated">
      <div class="overflow-visible px-[18px] pb-[24px] pt-[24px] sm:px-[24px] sm:pt-[28px] lg:px-[36px] lg:pb-[28px] lg:pt-[34px]">
        <div class="notification-toolbar grid items-end gap-[12px]">
          <div class="notification-toolbar__field">
              <label for="property-name" class="mb-4 block text-[16px] font-medium tracking-[-0.01em] text-text">Property Name</label>
              <SelectField
                id="property-name"
                bind:value={propertyFilter}
                options={propertyOptions}
                placeholder="Select Property"
                buttonClass="relative inline-flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[16px] font-medium text-text"
                menuClass="absolute left-0 right-0 z-20 mt-2 rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
                optionClass="block w-full px-5 py-3 text-left text-[15px] text-text transition hover:bg-bg"
                selectedOptionClass="bg-bg"
              />
            </div>

          <div class="notification-toolbar__field">
              <label for="alert-type-filter" class="mb-4 block text-[16px] font-medium tracking-[-0.01em] text-text">Alert</label>
              <SelectField
                id="alert-type-filter"
                bind:value={alertFilter}
                options={alertOptions}
                placeholder="Select Alert"
                buttonClass="relative inline-flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[16px] font-medium text-text"
                menuClass="absolute left-0 right-0 z-20 mt-2 rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
                optionClass="block w-full px-5 py-3 text-left text-[15px] text-text transition hover:bg-bg"
                selectedOptionClass="bg-bg"
              />
            </div>

          <button
            type="button"
            class="notification-toolbar__reset inline-flex h-[54px] min-w-[112px] items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[16px] font-semibold text-white"
            onclick={resetFilters}
          >
            Reset
          </button>

          <div class="notification-toolbar__pagination flex items-center justify-end gap-[12px] whitespace-nowrap text-[15px] text-[#5d6675] dark:text-[#B3B9C3]">
            <span class="min-w-[120px] text-right">{startIndex}-{endIndex} of {totalRows}</span>
            <button
              type="button"
              aria-label="Previous page"
              class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-bg text-[#b8c0cc] disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#7f90a8]"
              disabled={currentPage === 1}
              onclick={() => (currentPage = Math.max(1, currentPage - 1))}
            >
              <svg viewBox="0 0 20 20" class="h-6 w-6 fill-none stroke-current stroke-[2.2]">
                <path d="m12 4-6 6 6 6"></path>
              </svg>
            </button>
            <button
              type="button"
              aria-label="Next page"
              class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-[#2876f6] text-white disabled:cursor-not-allowed disabled:opacity-60"
              disabled={currentPage === totalPages || totalRows === 0}
              onclick={() => (currentPage = Math.min(totalPages, currentPage + 1))}
            >
              <svg viewBox="0 0 20 20" class="h-6 w-6 fill-none stroke-current stroke-[2.2]">
                <path d="m8 4 6 6-6 6"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div class="overflow-x-auto px-[18px] pb-6 sm:px-[24px] lg:px-7 lg:pb-7">
        <table class="w-full table-fixed border-separate border-spacing-0">
          <colgroup>
            <col style="width: 31%;" />
            <col style="width: 21%;" />
            <col style="width: 17%;" />
            <col style="width: 15%;" />
            <col style="width: 16%;" />
          </colgroup>
          <thead>
            <tr class="text-left">
              <th class="border-b border-border py-5 pr-6 text-[14px] font-semibold tracking-[-0.02em] text-text">Alert</th>
              <th class="border-b border-border py-5 pr-6 text-[14px] font-semibold tracking-[-0.02em] text-text">Type</th>
              <th class="border-b border-border py-5 pr-6 text-[14px] font-semibold tracking-[-0.02em] text-text">Property</th>
              <th class="border-b border-border py-5 pr-6 text-[14px] font-semibold tracking-[-0.02em] text-text">City</th>
              <th class="border-b border-border py-5 text-[14px] font-semibold tracking-[-0.02em] text-text">Date</th>
            </tr>
          </thead>
          <tbody>
            {#if paginatedRows.length > 0}
              {#each paginatedRows as row, index}
                <tr>
                  <td class="relative border-b border-border py-7 pr-6 align-middle text-[14px] leading-[1.45] text-[#596273] dark:text-[#B3B9C3]">
                    <div class="max-w-[235px]">
                      <p class="break-words">
                        {previewAlert(row.alert)}
                        {#if row.details.length > 58}
                          <button
                            type="button"
                            class="ml-1 inline-flex text-[14px] font-semibold text-[#2876f6]"
                            data-notification-popover-trigger="true"
                            onclick={() => togglePopover(row.id)}
                          >
                            See more
                          </button>
                        {/if}
                      </p>
                    </div>

                    {#if openPopoverId === row.id}
                      <div
                        bind:this={activePopoverElement}
                        class="notification-popover absolute left-0 top-[calc(100%-8px)] z-10 w-[430px] max-w-[calc(100vw-96px)] rounded-[14px] bg-surface px-5 py-4 text-[14px] leading-[1.65] text-text shadow-[0_18px_40px_rgba(15,23,42,0.14)] ring-1 ring-border"
                        class:absolute-open-above={shouldOpenAbove(index, paginatedRows.length)}
                      >
                        <button type="button" class="absolute right-4 top-3 text-[28px] leading-none text-text" onclick={() => togglePopover(row.id)}>×</button>
                        <p class="pr-6 break-words">{row.details}</p>
                      </div>
                    {/if}
                  </td>

                  <td class="border-b border-border py-7 pr-6 align-middle">
                    <div class="flex items-center gap-4">
                      <span class="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-[#ff642b] text-white">
                        {#if row.icon === 'hail'}
                          <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                            <path d="M8 16a4 4 0 1 1 .6-7.95A5 5 0 0 1 18 9.5a3.5 3.5 0 0 1-.3 7"></path>
                            <circle cx="9.25" cy="18.4" r="1" fill="currentColor" stroke="none"></circle>
                            <circle cx="12.1" cy="20" r="1" fill="currentColor" stroke="none"></circle>
                            <circle cx="14.95" cy="18.4" r="1" fill="currentColor" stroke="none"></circle>
                          </svg>
                        {:else if row.icon === 'wind' || row.icon === 'blizzard' || row.icon === 'tornado'}
                          <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                            <path d="M4 9h10a2.5 2.5 0 1 0-2.2-3.7"></path>
                            <path d="M2 13h13a2.5 2.5 0 1 1-2.1 3.8"></path>
                            <path d="M5 17h6"></path>
                          </svg>
                        {:else if row.icon === 'thunderstorm'}
                          <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                            <path d="M8 16a4 4 0 1 1 .6-7.95A5 5 0 0 1 18 9.5a3.5 3.5 0 0 1-.3 7"></path>
                            <path d="m11 12-2 4h3l-1 4 4-6h-3l1-2"></path>
                          </svg>
                        {:else if row.icon === 'flood'}
                          <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                            <path d="M8 16a4 4 0 1 1 .6-7.95A5 5 0 0 1 18 9.5a3.5 3.5 0 0 1-.3 7"></path>
                            <path d="M9 18.5v2M12 17.5v3M15 18.5v2"></path>
                          </svg>
                        {:else if row.icon === 'heat' || row.icon === 'fire'}
                          <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                            <circle cx="12" cy="12" r="4"></circle>
                            <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"></path>
                          </svg>
                        {/if}
                      </span>
                      <span class="text-[14px] font-medium text-[#596273] dark:text-[#B3B9C3]">{row.typeLabel}</span>
                    </div>
                  </td>

                  <td class="border-b border-border py-7 pr-6 align-middle text-[14px] font-semibold leading-[1.2] text-[#2876f6]">
                    <a href={`/properties/${row.propertyId}`}>{row.property}</a>
                  </td>

                  <td class="border-b border-border py-7 pr-6 align-middle text-[14px] text-[#596273] dark:text-[#B3B9C3]">{row.city}</td>

                  <td class="border-b border-border py-7 align-middle text-[14px] text-[#596273] dark:text-[#B3B9C3]">{row.date}</td>
                </tr>
              {/each}
            {:else}
              <tr>
                <td colspan="5" class="border-b border-border py-10 text-center text-[15px] text-muted">
                  No notifications match the selected filters.
                </td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>

      <div class="flex items-center justify-end gap-4 px-[18px] pb-6 text-[14px] text-[#5d6675] dark:text-[#B3B9C3] sm:px-[24px] lg:px-7">
        <span>{startIndex}-{endIndex} of {totalRows}</span>
        <button
          type="button"
          aria-label="Previous page"
          class="flex h-[44px] w-[44px] items-center justify-center rounded-[10px] bg-bg text-[#b8c0cc] disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#7f90a8]"
          disabled={currentPage === 1}
          onclick={() => (currentPage = Math.max(1, currentPage - 1))}
        >
          <svg viewBox="0 0 20 20" class="h-6 w-6 fill-none stroke-current stroke-[2.2]">
            <path d="m12 4-6 6 6 6"></path>
          </svg>
        </button>
        <button
          type="button"
          aria-label="Next page"
          class="flex h-[44px] w-[44px] items-center justify-center rounded-[10px] bg-[#2876f6] text-white disabled:cursor-not-allowed disabled:opacity-60"
          disabled={currentPage === totalPages || totalRows === 0}
          onclick={() => (currentPage = Math.min(totalPages, currentPage + 1))}
        >
          <svg viewBox="0 0 20 20" class="h-6 w-6 fill-none stroke-current stroke-[2.2]">
            <path d="m8 4 6 6-6 6"></path>
          </svg>
        </button>
      </div>
    </div>
  </section>
</div>

<style>
  :global(.dark) .notifications-shell,
  :global(.dark) .notifications-panel {
    background: #232c3d;
  }

  :global(.dark) .notifications-shell {
    background: transparent;
    border-color: transparent;
  }

  .notification-popover.absolute-open-above {
    top: auto;
    bottom: calc(100% - 8px);
  }

  @media (max-width: 1024px) {
    .notification-popover {
      width: min(560px, calc(100vw - 88px));
      font-size: 16px;
    }
  }

  .notification-toolbar {
    grid-template-columns: minmax(0, 300px) minmax(0, 300px) 112px minmax(198px, 1fr);
  }

  .notification-toolbar__field {
    width: 100%;
    max-width: 300px;
  }

  @media (max-width: 1320px) {
    .notification-toolbar {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .notification-toolbar__field {
      max-width: none;
    }

    .notification-toolbar__reset {
      grid-column: 1;
      width: 112px;
    }

    .notification-toolbar__pagination {
      grid-column: 2;
      width: 100%;
      justify-content: flex-end;
      min-width: 0;
    }

    .notification-toolbar__pagination > span {
      min-width: 0;
      flex: 1 1 auto;
      text-align: right;
    }

    .notification-toolbar__pagination > button {
      flex: 0 0 54px;
    }
  }

  @media (max-width: 1180px) {
    .notification-toolbar {
      grid-template-columns: 1fr;
    }

    .notification-toolbar__reset,
    .notification-toolbar__pagination {
      grid-column: auto;
      width: 100%;
    }

    .notification-toolbar__pagination {
      justify-content: space-between;
      align-items: center;
    }

    .notification-toolbar__pagination > span {
      text-align: left;
    }

    .notification-toolbar__pagination > button {
      flex: 0 0 54px;
    }

    .notification-toolbar__field {
      max-width: none;
    }

    .notification-popover,
    .notification-popover.absolute-open-above {
      position: fixed;
      left: 16px;
      right: 16px;
      top: 50%;
      bottom: auto;
      width: auto;
      transform: translateY(-50%);
      font-size: 15px;
      line-height: 1.5;
    }
    .notifications-panel .overflow-x-auto {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .notifications-panel table {
      min-width: 980px;
      table-layout: fixed;
    }
  }

  @media (min-width: 1181px) and (max-width: 1320px) {
    .notifications-panel table {
      table-layout: fixed;
    }

    .notifications-panel tbody td,
    .notifications-panel thead th {
      min-width: 0;
    }
  }
</style>
