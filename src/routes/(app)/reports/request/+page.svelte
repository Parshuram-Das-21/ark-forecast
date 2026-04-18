<script lang="ts">
  import type { Property } from '$types/domain';

  export let data: {
    properties: Property[];
  };

  let selectedIds: string[] = [];
  let keyword = '';
  let propertyName = '';

  $: filteredProperties = data.properties.filter((property) => {
    const haystack = `${property.name} ${property.street1} ${property.city} ${property.state}`.toLowerCase();
    const matchesKeyword = !keyword || haystack.includes(keyword.toLowerCase());
    const matchesProperty = !propertyName || property.name.toLowerCase().includes(propertyName.toLowerCase());
    return matchesKeyword && matchesProperty;
  });

  function toggleProperty(id: string) {
    selectedIds = selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id];
  }
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <div>
      <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Damage Report</h1>
      <p class="mt-2 text-[14px] font-normal text-muted">
        Select portfolio properties for a historical damage report request
      </p>
    </div>
    <a
      href="/reports/damage"
      class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[999px] bg-[#2876f6] px-[22px] py-[12px] text-[16px] font-semibold text-white shadow-[0_14px_24px_rgba(40,118,246,0.18)] sm:w-auto sm:min-w-[182px]"
    >
      Request Report
    </a>
  </div>

  <section class="rounded-[4px] border border-border bg-surface px-[18px] py-[22px] shadow-[0_2px_6px_rgba(16,24,40,0.04)] sm:px-[26px] sm:py-[28px]">
    <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex flex-col gap-4 md:flex-row md:items-center">
        <div class="relative">
          <input
            bind:value={propertyName}
            placeholder="Property Name"
            class="h-[48px] w-full rounded-[12px] border border-border bg-surface-elevated px-4 pr-10 text-[15px] text-text outline-none placeholder:text-muted md:min-w-[240px]"
          />
          <svg viewBox="0 0 16 16" class="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-muted stroke-[1.8]">
            <path d="m3 6 5 5 5-5"></path>
          </svg>
        </div>

        <div class="relative">
          <input
            bind:value={keyword}
            placeholder="Search keywords"
            class="h-[48px] w-full rounded-[12px] border border-border bg-surface-elevated px-4 pr-10 text-[15px] text-text outline-none placeholder:text-muted md:min-w-[240px]"
          />
          <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-[#2876f6] stroke-[1.8]">
            <circle cx="11" cy="11" r="6"></circle>
            <path d="m20 20-4.35-4.35"></path>
          </svg>
        </div>
      </div>

      <div class="text-[14px] font-semibold text-text">{selectedIds.length} properties selected</div>
    </div>

    <div class="mt-6 space-y-4">
      {#each filteredProperties as property}
        <label
          class="flex cursor-pointer items-center gap-5 rounded-[28px] border border-border bg-surface-elevated px-5 py-6 transition hover:border-[#bfd0e6] dark:hover:border-[#5c6b82]"
        >
          <input
            type="checkbox"
            checked={selectedIds.includes(property.id)}
            class="h-[18px] w-[18px] rounded-[4px] border-[#b8c5d8] text-[#2876f6] focus:ring-[#2876f6]"
            on:change={() => toggleProperty(property.id)}
          />

          <div class="min-w-0">
            <div class="text-[18px] font-semibold leading-[1.25] text-text dark:text-white">{property.name}</div>
            <div class="mt-2 text-[15px] leading-[1.35] text-muted">
              {property.street1}, {property.city}, {property.state}
            </div>
          </div>
        </label>
      {/each}
    </div>
  </section>
</div>
