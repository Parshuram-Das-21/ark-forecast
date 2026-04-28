<script lang="ts">
  import { goto } from '$app/navigation';
  import { fade } from 'svelte/transition';
  import ImageCropModal from '$components/ui/ImageCropModal.svelte';
  import SelectField from '$components/ui/SelectField.svelte';

  const selectOptions = ['Office', 'Residential', 'Retail', 'Industrial'];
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
  const countryOptions = ['United States', 'Canada'].map((label) => ({ value: label, label }));
  const propertyTypeOptions = selectOptions.map((label) => ({ value: label, label }));
  let showSuccess = $state(false);
  let imageInput: HTMLInputElement | null = null;
  let csvInput: HTMLInputElement | null = null;
  let imagePreviewUrl = $state('');
  let cropImageSrc = $state('');
  let cropImageName = $state('');
  let csvFile = $state<File | null>(null);
  let imageDragActive = $state(false);
  let csvDragActive = $state(false);
  let bulkUploadState = $state<{
    uploading: boolean;
    success: string;
    error: string;
    createdCount: number;
    errorLines: string[];
  }>({
    uploading: false,
    success: '',
    error: '',
    createdCount: 0,
    errorLines: []
  });
  let imagePayload = $state<{
    dataUrl: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  let form = $state({
    propertyName: '',
    street1: '',
    street2: '',
    city: '',
    zip: '',
    zipError: '',
    state: '',
    country: 'United States',
    propertyType: 'Office',
    propertySubtype: '',
    areaSqFt: '',
    valuation: '',
    yearBuilt: '',
    fips: '',
    lotSize: '',
    buildingArea: '',
    assessedLandValue: '',
    assessedImprovementValue: '',
    totalAssessedValue: '',
    totalMarketValue: '',
    marketValueLand: '',
    marketValueImprovement: '',
    standardizedLandUseCode: '',
    netRentableArea: '',
    accountAddress: '',
    accountNumber: '',
    accParcelStateCounty: '',
    legalBriefDescription: '',
    legalBriefFullDescription: '',
    notes: '',
    saveError: '',
    isSaving: false
  });
  const stateOptions = $derived.by(() => {
    const labels = form.country === 'Canada' ? canadaProvinceLabels : usStateLabels;
    return labels.map((label) => ({ value: label, label }));
  });

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Unable to read property image.'));
      reader.readAsDataURL(file);
    });

  const readFileAsText = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Unable to read CSV file.'));
      reader.readAsText(file);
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

  function setCsvFile(file: File | null) {
    csvFile = file;
    bulkUploadState.success = '';
    bulkUploadState.error = '';
    bulkUploadState.createdCount = 0;
    bulkUploadState.errorLines = [];
  }

  function handleCsvSelection(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (!file) {
      setCsvFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setCsvFile(null);
      bulkUploadState.error = 'Please choose a valid CSV file.';
      input.value = '';
      return;
    }

    setCsvFile(file);
  }

  function handleCsvDrop(event: DragEvent) {
    event.preventDefault();
    csvDragActive = false;
    const file = event.dataTransfer?.files?.[0] ?? null;

    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setCsvFile(null);
      bulkUploadState.error = 'Please choose a valid CSV file.';
      return;
    }

    setCsvFile(file);
    if (csvInput) {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      csvInput.files = dataTransfer.files;
    }
  }

  async function bulkUploadProperties() {
    if (!csvFile) {
      bulkUploadState.error = 'Please select a CSV file first.';
      return;
    }

    bulkUploadState.uploading = true;
    bulkUploadState.success = '';
    bulkUploadState.error = '';
    bulkUploadState.createdCount = 0;
    bulkUploadState.errorLines = [];

    try {
      const csvText = await readFileAsText(csvFile);
      const response = await fetch('/api/properties/bulk', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({ csvText })
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to upload the CSV file.');
      }

      const errorLines = [...(payload?.validationErrors ?? []), ...(payload?.serviceErrors ?? [])].map(
        (entry: { row: number; message: string }) => `Row ${entry.row}: ${entry.message}`
      );

      bulkUploadState.createdCount = payload?.createdCount ?? 0;
      bulkUploadState.errorLines = errorLines;
      bulkUploadState.success =
        payload?.createdCount > 0
          ? `${payload.createdCount} ${payload.createdCount === 1 ? 'property was' : 'properties were'} uploaded successfully.`
          : '';
      if ((payload?.createdCount ?? 0) === 0 && errorLines.length > 0) {
        bulkUploadState.error = 'No properties were uploaded.';
      }
    } catch (error) {
      bulkUploadState.error = error instanceof Error ? error.message : 'Unable to upload the CSV file.';
    } finally {
      bulkUploadState.uploading = false;
    }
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
      const response = await fetch('/api/properties', {
        method: 'POST',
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
        throw new Error(payload?.message ?? 'Unable to save property.');
      }

      form = {
        propertyName: '',
        street1: '',
        street2: '',
        city: '',
        zip: '',
        zipError: '',
        state: '',
        country: 'United States',
        propertyType: 'Office',
        propertySubtype: '',
        areaSqFt: '',
        valuation: '',
        yearBuilt: '',
        fips: '',
        lotSize: '',
        buildingArea: '',
        assessedLandValue: '',
        assessedImprovementValue: '',
        totalAssessedValue: '',
        totalMarketValue: '',
        marketValueLand: '',
        marketValueImprovement: '',
        standardizedLandUseCode: '',
        netRentableArea: '',
        accountAddress: '',
        accountNumber: '',
        accParcelStateCounty: '',
        legalBriefDescription: '',
        legalBriefFullDescription: '',
        notes: '',
        saveError: '',
        isSaving: false
      };
      imagePreviewUrl = '';
      imagePayload = null;
      showSuccess = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        showSuccess = false;
      }, 4500);
    } catch (error) {
      form.saveError = error instanceof Error ? error.message : 'Unable to save property.';
    } finally {
      form.isSaving = false;
    }
  }
</script>

<div class="mx-auto w-full space-y-4 px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
    <h1 class="app-page-title font-semibold leading-tight text-text">Add Property</h1>
    <a
      href="/sample-files/properties-sample.csv"
      download="properties-sample.csv"
      class="inline-flex min-h-[48px] items-center justify-center rounded-[6px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[11px] font-semibold text-white"
    >
      Download Sample CSV File
    </a>
  </div>

  {#if showSuccess}
    <div transition:fade={{ duration: 280 }} class="flex justify-center">
      <div class="flex items-center gap-3 rounded-[6px] bg-[#22c55e] px-4 py-3 text-[13px] font-semibold text-white shadow-sm">
        <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 shrink-0"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd"/></svg>
        <span>Property added successfully.</span>
        <button type="button" onclick={() => (showSuccess = false)} class="ml-1 leading-none opacity-75 hover:opacity-100">✕</button>
      </div>
    </div>
  {/if}

  <section class="relative overflow-hidden rounded-[8px] border border-border bg-surface">
    <div class="grid xl:grid-cols-[0.9fr_1.1fr]">
      <div class="border-b border-border p-4 sm:p-5 xl:border-b-0 xl:border-r">
        <p class="text-[12px] font-extrabold tracking-[0.06em] text-text">OPTION 1</p>

        <form class="mt-5 space-y-4">
          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Property Name<sup class="required-mark">*</sup></span>
            <input bind:value={form.propertyName} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Street 1<sup class="required-mark">*</sup></span>
            <input bind:value={form.street1} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Street 2 (optional)</span>
            <input bind:value={form.street2} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">City<sup class="required-mark">*</sup></span>
            <input bind:value={form.city} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Zip Code<sup class="required-mark">*</sup></span>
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
            <span class="mb-2 block text-[14px] font-normal text-text">State<sup class="required-mark">*</sup></span>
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
            <span class="mb-2 block text-[14px] font-normal text-text">Country<sup class="required-mark">*</sup></span>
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

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Property Type</span>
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
            <span class="mb-2 block text-[14px] font-normal text-text">Property Sub Type</span>
            <input bind:value={form.propertySubtype} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Year Built</span>
            <input bind:value={form.yearBuilt} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Area (square feet)</span>
            <input bind:value={form.areaSqFt} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Property Valuation (example: 4000000)</span>
            <input bind:value={form.valuation} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
          </label>

          <div class="grid gap-4 md:grid-cols-2">
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">FIPS</span>
              <input bind:value={form.fips} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Lot Size</span>
              <input bind:value={form.lotSize} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Building Area</span>
              <input bind:value={form.buildingArea} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Net Rentable Area</span>
              <input bind:value={form.netRentableArea} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Assessed Land Value</span>
              <input bind:value={form.assessedLandValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Assessed Improvement Value</span>
              <input bind:value={form.assessedImprovementValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Total Assessed Value</span>
              <input bind:value={form.totalAssessedValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Total Market Value</span>
              <input bind:value={form.totalMarketValue} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Market Value Land</span>
              <input bind:value={form.marketValueLand} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Market Value Improvement</span>
              <input bind:value={form.marketValueImprovement} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Standardized Land Use Code</span>
              <input bind:value={form.standardizedLandUseCode} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Account Number</span>
              <input bind:value={form.accountNumber} class="h-10 w-full rounded-[4px] border border-border bg-surface-elevated px-3 text-[14px] text-text outline-none" />
            </label>
            <label class="block md:col-span-2">
              <span class="mb-2 block text-[14px] font-normal text-text">Account Address</span>
              <textarea bind:value={form.accountAddress} class="min-h-[72px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Acc Parcel State County</span>
              <textarea bind:value={form.accParcelStateCounty} class="min-h-[72px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
            <label class="block">
              <span class="mb-2 block text-[14px] font-normal text-text">Legal Brief Description</span>
              <textarea bind:value={form.legalBriefDescription} class="min-h-[72px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
            <label class="block md:col-span-2">
              <span class="mb-2 block text-[14px] font-normal text-text">Legal Brief Full Description</span>
              <textarea bind:value={form.legalBriefFullDescription} class="min-h-[92px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
            </label>
          </div>

          <label class="block">
            <span class="mb-2 block text-[14px] font-normal text-text">Notes</span>
            <textarea bind:value={form.notes} class="min-h-[92px] w-full rounded-[4px] border border-border bg-surface-elevated px-3 py-3 text-[14px] text-text outline-none"></textarea>
          </label>

          <div>
            <span class="mb-2 block text-[14px] font-normal text-text">Property Image</span>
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
                  </div>
                </div>
                {#if imagePreviewUrl}
                  <img
                    src={imagePreviewUrl}
                    alt="Selected property preview"
                    class="h-[92px] w-[120px] rounded-[6px] object-cover"
                  />
                {/if}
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
            <button
              type="button"
              onclick={() => goto('/properties/list')}
              class="inline-flex min-h-[48px] items-center justify-center rounded-[4px] border border-[var(--card-blue)] px-[22px] py-[12px] text-[14px] font-semibold text-[var(--card-blue)]"
            >
              Cancel
            </button>
          </div>
          {#if form.saveError}
            <p class="text-[14px] font-semibold text-[#dc2626]">{form.saveError}</p>
          {/if}
        </form>
      </div>

      <div class="p-4 sm:p-5">
        <p class="text-[12px] font-extrabold tracking-[0.06em] text-text">OPTION 2</p>
        <input
          bind:this={csvInput}
          type="file"
          accept=".csv,text/csv"
          class="hidden"
          onchange={handleCsvSelection}
        />
        <div
          class:!border-[var(--card-blue)]={csvDragActive}
          class="mt-6 rounded-[8px] border border-dashed border-border px-6 py-12 transition-colors"
          ondragenter={(event) => {
            event.preventDefault();
            csvDragActive = true;
          }}
          ondragover={(event) => {
            event.preventDefault();
            csvDragActive = true;
          }}
          ondragleave={(event) => {
            event.preventDefault();
            csvDragActive = false;
          }}
          ondrop={handleCsvDrop}
        >
          <div class="mx-auto max-w-[240px] text-center">
            <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-[8px] bg-bg text-muted">
              <svg viewBox="0 0 24 24" class="h-7 w-7 fill-none stroke-current stroke-[1.8]">
                <path d="M12 16V4"></path>
                <path d="m7 9 5-5 5 5"></path>
                <path d="M5 20h14"></path>
              </svg>
            </div>
            <p class="mt-4 text-[14px] font-semibold text-text">
              Drop your CSV here, or
              <button
                type="button"
                class="ml-1 text-[14px] font-semibold text-[var(--card-blue)]"
                onclick={() => csvInput?.click()}
              >
                browse
              </button>
            </p>
            <p class="mt-2 text-[11px] leading-5 text-muted">
              Save file from your spreadsheet program as CSV (comma separated values) file to upload multiple properties at once.
            </p>
            {#if csvFile}
              <p class="mt-3 text-[12px] font-medium text-text">{csvFile.name}</p>
            {/if}
            <button
              type="button"
              class="mt-4 rounded-[4px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[11px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!csvFile || bulkUploadState.uploading}
              onclick={bulkUploadProperties}
            >
              {bulkUploadState.uploading ? 'Uploading...' : 'Bulk Upload'}
            </button>
            {#if bulkUploadState.success}
              <p class="mt-4 text-[12px] font-semibold text-[#16a34a]">{bulkUploadState.success}</p>
            {/if}
            {#if bulkUploadState.error}
              <p class="mt-4 text-[12px] font-semibold text-[#dc2626]">{bulkUploadState.error}</p>
            {/if}
            {#if bulkUploadState.errorLines.length > 0}
              <div class="mt-4 max-h-[160px] overflow-y-auto rounded-[6px] bg-bg px-3 py-3 text-left">
                <ul class="space-y-1 text-[11px] text-[#dc2626]">
                  {#each bulkUploadState.errorLines as line}
                    <li>{line}</li>
                  {/each}
                </ul>
              </div>
            {/if}
          </div>
        </div>
      </div>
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
