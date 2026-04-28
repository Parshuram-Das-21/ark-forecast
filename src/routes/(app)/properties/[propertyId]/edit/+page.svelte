<script lang="ts">
  import { goto } from '$app/navigation';
  import ImageCropModal from '$components/ui/ImageCropModal.svelte';
  import SelectField from '$components/ui/SelectField.svelte';

  let { data } = $props();

  const property = $state.snapshot(data.property);
  const advanced = property.advancedDetails ?? {};

  const withCurrent = (values: string[], currentValue: string) =>
    [...new Set([...values, currentValue].filter((value) => value && value.trim().length > 0))];

  const usStateLabels = [
    'AL',
    'AK',
    'AZ',
    'AR',
    'CA',
    'CO',
    'CT',
    'DE',
    'FL',
    'GA',
    'HI',
    'ID',
    'IL',
    'IN',
    'IA',
    'KS',
    'KY',
    'LA',
    'ME',
    'MD',
    'MA',
    'MI',
    'MN',
    'MS',
    'MO',
    'MT',
    'NE',
    'NV',
    'NH',
    'NJ',
    'NM',
    'NY',
    'NC',
    'ND',
    'OH',
    'OK',
    'OR',
    'PA',
    'RI',
    'SC',
    'SD',
    'TN',
    'TX',
    'UT',
    'VT',
    'VA',
    'WA',
    'WV',
    'WI',
    'WY'
  ];
  const canadaProvinceLabels = ['AB', 'BC', 'MB', 'NB', 'NL', 'NT', 'NS', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'];
  const countryOptions = withCurrent(['United States', 'Canada'], property.country).map((label) => ({ value: label, label }));
  const propertyTypeOptions = withCurrent(['Office', 'Residential', 'Retail', 'Industrial'], property.propertyType ?? '').map((label) => ({
    value: label,
    label
  }));
  let imageInput: HTMLInputElement | null = null;
  let imageDragActive = $state(false);
  let imagePreviewUrl = $state(property.imageUrl ?? '');
  let cropImageSrc = $state('');
  let cropImageName = $state('');
  let imagePayload = $state<{
    dataUrl: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);

  let form = $state({
    propertyName: property.name ?? '',
    street1: property.street1 ?? '',
    street2: property.street2 ?? '',
    city: property.city ?? '',
    zip: property.zip ?? '',
    zipError: '',
    state: property.state ?? '',
    country: property.country ?? 'United States',
    propertyType: property.propertyType ?? '',
    propertySubtype: property.propertySubtype ?? '',
    areaSqFt: property.areaSqFt ? String(property.areaSqFt) : '',
    valuation: property.valuation ? String(property.valuation) : '',
    yearBuilt: property.yearBuilt ? String(property.yearBuilt) : '',
    fips: advanced.fips ?? '',
    lotSize: advanced.lotSize ?? '',
    buildingArea: advanced.buildingArea ?? '',
    assessedLandValue: advanced.assessedLandValue ?? '',
    assessedImprovementValue: advanced.assessedImprovementValue ?? '',
    totalAssessedValue: advanced.totalAssessedValue ?? '',
    totalMarketValue: advanced.totalMarketValue ?? '',
    marketValueLand: advanced.marketValueLand ?? '',
    marketValueImprovement: advanced.marketValueImprovement ?? '',
    standardizedLandUseCode: advanced.standardizedLandUseCode ?? '',
    netRentableArea: advanced.netRentableArea ?? '',
    accountAddress: advanced.accountAddress ?? '',
    accountNumber: advanced.accountNumber ?? '',
    accParcelStateCounty: advanced.accParcelStateCounty ?? '',
    legalBriefDescription: advanced.legalBriefDescription ?? '',
    legalBriefFullDescription: advanced.legalBriefFullDescription ?? '',
    notes: property.notes ?? '',
    saveError: '',
    isSaving: false
  });
  const stateOptions = $derived.by(() => {
    const labels = form.country === 'Canada' ? canadaProvinceLabels : usStateLabels;
    return withCurrent(labels, form.state).map((label) => ({ value: label, label }));
  });

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Unable to read property image.'));
      reader.readAsDataURL(file);
    });

  async function handleImageSelection(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      form.saveError = 'Please choose a valid image file.';
      input.value = '';
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      cropImageSrc = dataUrl;
      cropImageName = file.name;
      form.saveError = '';
    } catch (error) {
      form.saveError = error instanceof Error ? error.message : 'Unable to read property image.';
    }
  }

  function cancelImageCrop() {
    cropImageSrc = '';
    cropImageName = '';
    if (imageInput) {
      imageInput.value = '';
    }
  }

  function handleImageDrop(event: DragEvent) {
    event.preventDefault();
    imageDragActive = false;
    const file = event.dataTransfer?.files?.[0] ?? null;
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      form.saveError = 'Please choose a valid image file.';
      return;
    }

    readFileAsDataUrl(file)
      .then((dataUrl) => {
        cropImageSrc = dataUrl;
        cropImageName = file.name;
        form.saveError = '';
      })
      .catch((error) => {
        form.saveError = error instanceof Error ? error.message : 'Unable to read property image.';
      });
  }

  function saveCroppedImage(payload: {
    dataUrl: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  }) {
    imagePreviewUrl = payload.dataUrl;
    imagePayload = payload;
    cropImageSrc = '';
    cropImageName = '';
    if (imageInput) {
      imageInput.value = '';
    }
  }

  function handleZipInput(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    form.zip = input.value.replace(/\D/g, '').slice(0, 5);
    form.zipError = '';
  }

  async function saveProperty() {
    form.saveError = '';

    if (!form.propertyName || !form.street1 || !form.city || !form.zip || !form.state || !form.country) {
      form.saveError = 'Please fill in all required property fields.';
      return;
    }

    if (!/^\d{5}$/.test(form.zip)) {
      form.zipError = 'Enter a valid 5-digit US zip code';
      return;
    }

    form.isSaving = true;

    try {
      const response = await fetch(`/api/properties/${property.id}`, {
        method: 'PUT',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          name: form.propertyName,
          street1: form.street1,
          street2: form.street2 || null,
          city: form.city,
          zip: form.zip || null,
          state: form.state,
          country: form.country,
          propertyType: form.propertyType || null,
          propertySubtype: form.propertySubtype || null,
          areaSqFt: form.areaSqFt === '' ? null : Number(form.areaSqFt),
          valuation: form.valuation === '' ? null : Number(form.valuation),
          yearBuilt: form.yearBuilt === '' ? null : Number(form.yearBuilt),
          notes: form.notes || null,
          image: imagePayload,
          advancedDetails: {
            fips: form.fips || null,
            lotSize: form.lotSize || null,
            buildingArea: form.buildingArea || null,
            assessedLandValue: form.assessedLandValue || null,
            assessedImprovementValue: form.assessedImprovementValue || null,
            totalAssessedValue: form.totalAssessedValue || null,
            totalMarketValue: form.totalMarketValue || null,
            marketValueLand: form.marketValueLand || null,
            marketValueImprovement: form.marketValueImprovement || null,
            standardizedLandUseCode: form.standardizedLandUseCode || null,
            netRentableArea: form.netRentableArea || null,
            accountAddress: form.accountAddress || null,
            accountNumber: form.accountNumber || null,
            accParcelStateCounty: form.accParcelStateCounty || null,
            legalBriefDescription: form.legalBriefDescription || null,
            legalBriefFullDescription: form.legalBriefFullDescription || null
          }
        })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message ?? 'Unable to update property.');
      }

      await goto(`/properties/${property.id}`);
    } catch (error) {
      form.saveError = error instanceof Error ? error.message : 'Unable to update property.';
    } finally {
      form.isSaving = false;
    }
  }
</script>

<div class="space-y-4 pb-4">
  <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
    <h1 class="app-page-title font-semibold leading-tight text-text">Edit Property</h1>
    <a
      href={`/properties/${property.id}`}
      class="inline-flex min-h-[48px] items-center justify-center rounded-[6px] border border-[var(--card-blue)] bg-transparent px-[22px] py-[12px] text-[15px] font-semibold text-[var(--card-blue)]"
    >
      Back to Property
    </a>
  </div>

  <section class="relative overflow-hidden rounded-[8px] border border-border bg-surface">
    <div class="p-4 sm:p-6">
      <form class="space-y-8">

        <!-- Section: Property Information -->
        <div>
          <p class="mb-4 text-[12px] font-extrabold tracking-[0.06em] text-text">PROPERTY INFORMATION</p>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block sm:col-span-2">
              <span class="mb-2 block text-[14px] font-semibold text-text">Property Name<sup class="required-mark">*</sup></span>
              <input bind:value={form.propertyName} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Street 1<sup class="required-mark">*</sup></span>
              <input bind:value={form.street1} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Street 2 (optional)</span>
              <input bind:value={form.street2} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">City<sup class="required-mark">*</sup></span>
              <input bind:value={form.city} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Zip Code<sup class="required-mark">*</sup></span>
              <input
                bind:value={form.zip}
                oninput={handleZipInput}
                maxlength={5}
                inputmode="numeric"
                class="h-10 w-full rounded-[4px] border bg-surface-elevated px-3 text-[14px] text-text outline-none {form.zipError ? 'border-danger' : 'border-border'}"
              />
              {#if form.zipError}
                <p class="mt-1 text-[12px] text-danger">{form.zipError}</p>
              {/if}
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">State<sup class="required-mark">*</sup></span>
              <SelectField
                bind:value={form.state}
                options={stateOptions}
                placeholder=""
                buttonClass="relative h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 pr-9 text-left text-[14px] text-text outline-none"
                menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[8px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
                optionClass="block w-full px-3 py-2.5 text-left text-[14px] text-text transition hover:bg-bg"
                selectedOptionClass="bg-bg"
              />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Country<sup class="required-mark">*</sup></span>
              <SelectField
                bind:value={form.country}
                options={countryOptions}
                placeholder=""
                buttonClass="relative h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 pr-9 text-left text-[14px] text-text outline-none"
                menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[8px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
                optionClass="block w-full px-3 py-2.5 text-left text-[14px] text-text transition hover:bg-bg"
                selectedOptionClass="bg-bg"
              />
            </label>
          </div>
        </div>

        <hr class="border-border" />

        <!-- Section: Property Details -->
        <div>
          <p class="mb-4 text-[12px] font-extrabold tracking-[0.06em] text-text">PROPERTY DETAILS</p>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Property Type</span>
              <SelectField
                bind:value={form.propertyType}
                options={propertyTypeOptions}
                placeholder=""
                buttonClass="relative h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 pr-9 text-left text-[14px] text-text outline-none"
                menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[8px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
                optionClass="block w-full px-3 py-2.5 text-left text-[14px] text-text transition hover:bg-bg"
                selectedOptionClass="bg-bg"
              />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Property Sub Type</span>
              <input bind:value={form.propertySubtype} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Year Built</span>
              <input bind:value={form.yearBuilt} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Area (square feet)</span>
              <input bind:value={form.areaSqFt} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block sm:col-span-2">
              <span class="mb-2 block text-[14px] font-semibold text-text">Property Valuation (example: 4000000)</span>
              <input bind:value={form.valuation} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
          </div>
        </div>

        <hr class="border-border" />

        <!-- Section: Assessment & Tax Data -->
        <div>
          <p class="mb-1 text-[12px] font-extrabold tracking-[0.06em] text-text">ASSESSMENT & TAX DATA</p>
          <p class="mb-4 text-[12px] text-muted">Optional fields populated from tax records and assessor data.</p>
          <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">FIPS</span>
              <input bind:value={form.fips} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Lot Size</span>
              <input bind:value={form.lotSize} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Building Area</span>
              <input bind:value={form.buildingArea} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Net Rentable Area</span>
              <input bind:value={form.netRentableArea} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Assessed Land Value</span>
              <input bind:value={form.assessedLandValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Assessed Improvement Value</span>
              <input bind:value={form.assessedImprovementValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Total Assessed Value</span>
              <input bind:value={form.totalAssessedValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Total Market Value</span>
              <input bind:value={form.totalMarketValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Market Value Land</span>
              <input bind:value={form.marketValueLand} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Market Value Improvement</span>
              <input bind:value={form.marketValueImprovement} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Standardized Land Use Code</span>
              <input bind:value={form.standardizedLandUseCode} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Account Number</span>
              <input bind:value={form.accountNumber} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block sm:col-span-2 xl:col-span-3">
              <span class="mb-2 block text-[14px] font-semibold text-text">Account Address</span>
              <textarea bind:value={form.accountAddress} class="min-h-[72px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Acc Parcel State County</span>
              <textarea bind:value={form.accParcelStateCounty} class="min-h-[72px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Legal Brief Description</span>
              <textarea bind:value={form.legalBriefDescription} class="min-h-[72px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
            <label class="block sm:col-span-2 xl:col-span-3">
              <span class="mb-2 block text-[14px] font-semibold text-text">Legal Brief Full Description</span>
              <textarea bind:value={form.legalBriefFullDescription} class="min-h-[92px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
          </div>
        </div>

        <hr class="border-border" />

        <!-- Section: Notes & Media -->
        <div>
          <p class="mb-4 text-[12px] font-extrabold tracking-[0.06em] text-text">NOTES & MEDIA</p>
          <div class="space-y-4">
            <label class="block">
              <span class="mb-2 block text-[14px] font-semibold text-text">Notes</span>
              <textarea bind:value={form.notes} class="min-h-[92px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
            <div>
              <span class="mb-2 block text-[14px] font-semibold text-text">Property Image</span>
              <input
                bind:this={imageInput}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp,image/jp2,image/j2k"
                class="hidden"
                onchange={handleImageSelection}
              />
              <div
                role="region"
                aria-label="Image drop zone"
                class:!border-[var(--card-blue)]={imageDragActive}
                class="rounded-[6px] border border-dashed border-border px-4 py-5 transition-colors"
                ondragenter={(event) => { event.preventDefault(); imageDragActive = true; }}
                ondragover={(event) => { event.preventDefault(); imageDragActive = true; }}
                ondragleave={(event) => { event.preventDefault(); imageDragActive = false; }}
                ondrop={handleImageDrop}
              >
                <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div class="flex items-center gap-3">
                    <div class="flex h-10 w-10 items-center justify-center rounded-[4px] bg-bg text-muted">
                      <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[1.8]">
                        <rect x="4" y="5" width="16" height="14" rx="2"></rect>
                        <circle cx="9" cy="10" r="1.5"></circle>
                        <path d="m20 15-4.5-4.5-5.5 5.5"></path>
                      </svg>
                    </div>
                    <div class="text-[14px]">
                      {#if imagePreviewUrl}
                        <p class="font-semibold text-text">Current property image</p>
                        <div class="mt-2 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            class="inline-flex items-center text-[14px] font-semibold text-[var(--card-blue)]"
                            onclick={() => imageInput?.click()}
                          >
                            Replace image
                          </button>
                          <p class="text-[12px] text-muted">Supports JPG, JPEG2000, PNG</p>
                        </div>
                      {:else}
                        <p class="flex flex-wrap items-center gap-1 font-semibold text-text">
                          Drop your image here, or
                          <button
                            type="button"
                            class="inline-flex items-center text-[14px] font-semibold leading-none text-[var(--card-blue)]"
                            onclick={() => imageInput?.click()}
                          >
                            browse
                          </button>
                        </p>
                        <p class="mt-1 text-[12px] text-muted">Supports JPG, JPEG2000, PNG</p>
                      {/if}
                    </div>
                  </div>
                  {#if imagePreviewUrl}
                    <img
                      src={imagePreviewUrl}
                      alt="Property preview"
                      class="h-[92px] w-[120px] rounded-[6px] object-cover"
                    />
                  {/if}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-2 pt-2 sm:flex-row">
          <button
            type="button"
            disabled={form.isSaving}
            onclick={saveProperty}
            class="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[4px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[14px] font-semibold text-white disabled:opacity-80"
          >
            {#if form.isSaving}
              <svg viewBox="0 0 24 24" class="h-4 w-4 animate-spin fill-none stroke-current stroke-[2]">
                <path d="M12 3a9 9 0 1 1-9 9"></path>
              </svg>
              Saving...
            {:else}
              Save Property
            {/if}
          </button>
          <button type="button" class="rounded-[4px] border border-[var(--card-blue)] px-4 py-2 text-[14px] font-semibold text-[var(--card-blue)]" onclick={() => goto(`/properties/${property.id}`)}>
            Cancel
          </button>
        </div>
        {#if form.saveError}
          <p class="text-[14px] font-semibold text-[#dc2626]">{form.saveError}</p>
        {/if}
      </form>
    </div>
  </section>
</div>

<ImageCropModal
  open={Boolean(cropImageSrc)}
  imageSrc={cropImageSrc}
  imageName={cropImageName}
  saving={form.isSaving}
  onCancel={cancelImageCrop}
  onSave={saveCroppedImage}
/>
