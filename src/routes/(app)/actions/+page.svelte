<script lang="ts">
  import SectionCard from '$components/cards/SectionCard.svelte';
  export let data;
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
    <SectionCard title="Available Actions" subtitle="Dashboard shortcuts converge into a shared request flow here">
      <div class="grid gap-3 md:grid-cols-2">
        {#each [
          'Request Site Visit',
          'Request Insurance Quote',
          'Request Property Tax Consult',
          'Request Legal Advice',
          'Request Insurance Policy Review',
          'Order Custom Damage Reports',
          'Request Emergency Repair Services',
          'Request HVAC Services',
          'Request Plumbing Services',
          'Request Funding'
        ] as action}
          <button type="button" class="rounded-[20px] border border-border bg-surface-elevated px-4 py-4 text-left text-sm font-semibold text-text">
            {action}
          </button>
        {/each}
      </div>
    </SectionCard>

    <SectionCard title="Recent Requests" subtitle="Mock persisted requests">
      <div class="space-y-3">
        {#each data.requests as request}
          <div class="rounded-[20px] border border-border bg-surface-elevated px-4 py-4">
            <p class="font-semibold text-text">{request.requestType}</p>
            <p class="mt-1 text-sm text-muted">{request.notes}</p>
          </div>
        {/each}
      </div>
    </SectionCard>
  </div>
</div>
