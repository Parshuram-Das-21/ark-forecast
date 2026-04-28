<script lang="ts">
  import { page } from '$app/stores';
  import { enhance } from '$app/forms';
  import SectionCard from '$components/cards/SectionCard.svelte';
  import SelectField from '$lib/components/auth/SelectField.svelte';

  export let data: {
    requests: Array<{ id: string; requestType: string; propertyName: string | null; status: string; notes: string; createdAt: string }>;
    properties: Array<{ id: string; name: string; street1: string; city: string }>;
  };
  export let form: { success?: boolean; error?: string; propertyError?: string } | null = null;

  const SERVICE_OPTIONS = [
    { value: 'Request Site Visit', label: 'Request Site Visit' },
    { value: 'Request Insurance Quote', label: 'Request Insurance Quote' },
    { value: 'Request Property Tax Consult', label: 'Request Property Tax Consult' },
    { value: 'Request Legal Advice', label: 'Request Legal Advice' },
    { value: 'Request Insurance Policy Review', label: 'Request Insurance Policy Review' },
    { value: 'Order Custom Damage Reports', label: 'Order Custom Damage Reports' },
    { value: 'Request Emergency Repair Services', label: 'Request Emergency Repair Services' },
    { value: 'Request HVAC Services', label: 'Request HVAC Services' },
    { value: 'Request Plumbing Services', label: 'Request Plumbing Services' },
    { value: 'Request Funding', label: 'Request Funding' },
    { value: 'Deploy First Responders', label: 'Deploy First Responders' },
    { value: 'Request More Property Information', label: 'Request More Property Information' }
  ];

  const SLUG_TO_SERVICE: Record<string, string> = {
    'site-visit': 'Request Site Visit',
    'insurance-quote': 'Request Insurance Quote',
    'property-tax-consult': 'Request Property Tax Consult',
    'legal-advice': 'Request Legal Advice',
    'insurance-policy-review': 'Request Insurance Policy Review',
    'custom-damage-reports': 'Order Custom Damage Reports',
    'emergency-repair': 'Request Emergency Repair Services',
    'hvac-services': 'Request HVAC Services',
    'plumbing-services': 'Request Plumbing Services',
    'funding': 'Request Funding',
    'deploy-first-responders': 'Deploy First Responders',
    'property-info': 'Request More Property Information'
  };

  $: propertyOptions = data.properties.map((p) => ({
    value: p.id,
    label: `${p.name} — ${p.street1}, ${p.city}`
  }));

  $: preselected = SLUG_TO_SERVICE[$page.url.searchParams.get('service') ?? ''] ?? '';
  $: selectedService = form?.success ? '' : preselected;
  $: preselectedProperty = $page.url.searchParams.get('property') ?? '';
  $: selectedProperty = form?.success ? '' : preselectedProperty;

  let submitting = false;

  const relative = (iso: string): string => {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const mins = Math.round(diff / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    return `${days}d ago`;
  };
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
    <SectionCard title="Request a Service" subtitle="Select the service you need and we'll connect you with the right team">
      {#if form?.success}
        <div class="rounded-[12px] bg-green-600 px-5 py-4">
          <p class="text-sm font-semibold text-white">Request submitted successfully</p>
          <p class="mt-1 text-sm text-white/80">Your request has been sent to ArkForecast for review. Our team will be in touch shortly.</p>
        </div>
        <div class="mt-4">
          <button
            type="button"
            class="text-sm font-semibold text-accent hover:underline"
            on:click={() => { form = null; selectedService = ''; selectedProperty = ''; }}
          >
            Submit another request
          </button>
        </div>
      {:else}
        <form
          method="POST"
          action="?/submit"
          use:enhance={() => {
            submitting = true;
            return async ({ update }) => {
              submitting = false;
              await update();
            };
          }}
          class="space-y-5"
        >
          <SelectField
            name="propertyId"
            label="Property"
            bind:value={selectedProperty}
            options={propertyOptions}
            placeholder="Select a property…"
            error={form?.propertyError}
          />

          <SelectField
            name="serviceType"
            label="Service Type"
            value={selectedService}
            options={SERVICE_OPTIONS}
            placeholder="Select a service…"
            error={form?.error}
          />

          <div class="space-y-1.5">
            <label for="notes" class="text-xs font-medium text-text">Additional Notes <span class="text-muted">(optional)</span></label>
            <textarea
              id="notes"
              name="notes"
              rows="3"
              placeholder="Any specific details or context for your request…"
              class="w-full rounded-[12px] border border-border bg-surface-elevated px-3.5 py-2.5 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2 resize-none"
            ></textarea>
          </div>

          <button
            type="submit"
            disabled={submitting}
            class="inline-flex min-h-[44px] w-full items-center justify-center rounded-[12px] bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-60"
          >
            {submitting ? 'Sending…' : 'Submit Request'}
          </button>
        </form>
      {/if}
    </SectionCard>

    <SectionCard title="Your Requests" subtitle="History of service requests submitted by your team">
      {#if data.requests.length === 0}
        <div class="rounded-[12px] border border-dashed border-border bg-surface p-8 text-center">
          <p class="text-sm font-semibold text-text">No requests yet</p>
          <p class="mt-1 text-sm text-muted">Submitted requests will appear here.</p>
        </div>
      {:else}
        <div class="space-y-3">
          {#each data.requests as request}
            <div class="rounded-[12px] border border-border bg-surface-elevated px-4 py-3">
              <div class="flex items-start justify-between gap-3">
                <p class="text-sm font-semibold text-text">{request.requestType}</p>
                <span class="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold {request.status === 'Submitted' ? 'bg-green-600 text-white' : 'bg-orange-500 text-white'}">
                  {request.status === 'Submitted' ? 'Reviewed' : 'Pending'}
                </span>
              </div>
              {#if request.propertyName}
                <p class="mt-1 text-xs font-medium text-accent">{request.propertyName}</p>
              {/if}
              {#if request.notes}
                <p class="mt-1 text-xs text-muted line-clamp-2">{request.notes}</p>
              {/if}
              <p class="mt-1.5 text-[11px] text-muted">{relative(request.createdAt)}</p>
            </div>
          {/each}
        </div>
      {/if}
    </SectionCard>
  </div>
</div>
