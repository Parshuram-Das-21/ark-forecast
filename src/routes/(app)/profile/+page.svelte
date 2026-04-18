<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { sessionStore } from '$stores/session';

  const phonePrefix = '+1';
  const MAX_FILE_SIZE = 5 * 1024 * 1024;

  const buildProfile = () => {
    const [firstName = '', ...rest] = ($sessionStore.userName || '').split(' ');
    return {
      firstName: firstName || 'Ark',
      lastName: rest.join(' '),
      title: $sessionStore.title || 'Dashboard User',
      email: $sessionStore.email || '',
      phone: $sessionStore.phone || ''
    };
  };

  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

  let profile = buildProfile();
  let profileSeed = '';
  let photoStep: 'closed' | 'upload' | 'crop' = 'closed';
  let saveError = '';
  let saveSuccess = '';
  let isSaving = false;
  let avatarError = '';
  let avatarSuccess = '';
  let isAvatarSaving = false;
  let isDraggingOver = false;
  let cropScale = 1;
  let cropX = 0;
  let cropY = 0;
  let dragActive = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let cropStartX = 0;
  let cropStartY = 0;
  let selectedImageSrc = '';
  let selectedImageName = '';
  let selectedImageMimeType = 'image/png';
  let selectedImageSize = 0;
  let currentAvatarUrl = '';
  let fileInput: HTMLInputElement | null = null;
  let cropViewport: HTMLDivElement | null = null;
  let cropImage: HTMLImageElement | null = null;
  let baseImageWidth = 0;
  let baseImageHeight = 0;
  let sliderPercentValue = 0;

  $: currentSeed = `${$sessionStore.userName}|${$sessionStore.email}|${$sessionStore.title}|${$sessionStore.avatarUrl}`;
  $: if (currentSeed !== profileSeed) {
    profile = buildProfile();
    currentAvatarUrl = $sessionStore.avatarUrl || '';
    profileSeed = currentSeed;
  }
  $: profileInitials = (profile.firstName[0] ?? 'A') + (profile.lastName[0] ?? '');
  $: isEditMode = $page.url.searchParams.get('mode') === 'edit';

  const resetProfile = () => {
    profile = buildProfile();
    currentAvatarUrl = $sessionStore.avatarUrl || '';
    saveError = '';
    saveSuccess = '';
    avatarError = '';
    avatarSuccess = '';
    photoStep = 'closed';
    clearCropState();
  };

  const clearCropState = () => {
    selectedImageSrc = '';
    selectedImageName = '';
    selectedImageMimeType = 'image/png';
    selectedImageSize = 0;
    cropScale = 1;
    cropX = 0;
    cropY = 0;
    baseImageWidth = 0;
    baseImageHeight = 0;
    dragActive = false;
    isDraggingOver = false;
    if (fileInput) {
      fileInput.value = '';
    }
  };

  const closeModal = () => {
    photoStep = 'closed';
    avatarError = '';
    isDraggingOver = false;
    dragActive = false;
  };

  const closeAndResetModal = () => {
    closeModal();
    clearCropState();
  };

  const handleEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && photoStep !== 'closed') {
      closeAndResetModal();
    }
  };

  const openUpload = () => {
    avatarError = '';
    avatarSuccess = '';
    photoStep = 'upload';
  };

  const triggerFilePicker = () => {
    avatarError = '';
    fileInput?.click();
  };

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Unable to read the selected image.'));
      reader.readAsDataURL(file);
    });

  const loadSelectedFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      avatarError = 'Please choose a JPG, PNG, or WEBP image.';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      avatarError = 'Profile image must be 5 MB or smaller.';
      return;
    }

    const dataUrl = await readFileAsDataUrl(file);
    selectedImageSrc = dataUrl;
    selectedImageName = file.name;
    selectedImageMimeType = file.type;
    selectedImageSize = file.size;
    cropScale = 1;
    cropX = 0;
    cropY = 0;
    baseImageWidth = 0;
    baseImageHeight = 0;
    avatarError = '';
    photoStep = 'crop';
  };

  const handleFileInput = async (event: Event) => {
    const target = event.currentTarget as HTMLInputElement | null;
    const file = target?.files?.[0];
    if (!file) return;

    try {
      await loadSelectedFile(file);
    } catch (error) {
      avatarError = error instanceof Error ? error.message : 'Unable to load the selected image.';
    }
  };

  const handleDrop = async (event: DragEvent) => {
    event.preventDefault();
    isDraggingOver = false;
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;

    try {
      await loadSelectedFile(file);
    } catch (error) {
      avatarError = error instanceof Error ? error.message : 'Unable to load the selected image.';
    }
  };

  const fitImageToViewport = () => {
    if (!cropViewport || !cropImage || !cropImage.naturalWidth || !cropImage.naturalHeight) {
      return;
    }

    const viewportRect = cropViewport.getBoundingClientRect();
    const viewportSize = Math.min(viewportRect.width, viewportRect.height);
    const fitScale = Math.max(viewportSize / cropImage.naturalWidth, viewportSize / cropImage.naturalHeight);
    baseImageWidth = cropImage.naturalWidth * fitScale;
    baseImageHeight = cropImage.naturalHeight * fitScale;
    cropX = 0;
    cropY = 0;
    cropScale = 1;
  };

  const clampCropPosition = () => {
    if (!cropViewport || !baseImageWidth || !baseImageHeight) return;

    const viewportRect = cropViewport.getBoundingClientRect();
    const scaledWidth = baseImageWidth * cropScale;
    const scaledHeight = baseImageHeight * cropScale;
    const maxOffsetX = Math.max(0, (scaledWidth - viewportRect.width) / 2);
    const maxOffsetY = Math.max(0, (scaledHeight - viewportRect.height) / 2);

    cropX = clamp(cropX, -maxOffsetX, maxOffsetX);
    cropY = clamp(cropY, -maxOffsetY, maxOffsetY);
  };

  const handleCropImageLoad = () => {
    fitImageToViewport();
  };

  const updateZoom = (nextZoom: number) => {
    cropScale = clamp(Number(nextZoom.toFixed(2)), 1, 2.4);
    clampCropPosition();
  };

  const decreaseZoom = () => updateZoom(cropScale - 0.1);
  const increaseZoom = () => updateZoom(cropScale + 0.1);
  $: sliderPercentValue = clamp(((cropScale - 1) / 1.4) * 100, 0, 100);

  const startDrag = (event: PointerEvent) => {
    if (!selectedImageSrc) return;

    dragActive = true;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    cropStartX = cropX;
    cropStartY = cropY;
    (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!dragActive) return;

    cropX = cropStartX + (event.clientX - dragStartX);
    cropY = cropStartY + (event.clientY - dragStartY);
    clampCropPosition();
  };

  const stopDrag = () => {
    dragActive = false;
  };

  const buildCroppedAvatarDataUrl = () => {
    if (!cropViewport || !cropImage || !selectedImageSrc || !baseImageWidth || !baseImageHeight) {
      throw new Error('No profile image selected.');
    }

    const viewportRect = cropViewport.getBoundingClientRect();
    const viewportSize = Math.min(viewportRect.width, viewportRect.height);
    const targetSize = 512;
    const factor = targetSize / viewportSize;
    const scaledWidth = baseImageWidth * cropScale;
    const scaledHeight = baseImageHeight * cropScale;
    const drawX = (viewportSize - scaledWidth) / 2 + cropX;
    const drawY = (viewportSize - scaledHeight) / 2 + cropY;

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('Unable to process the selected image.');
    }

    context.clearRect(0, 0, targetSize, targetSize);
    context.save();
    context.beginPath();
    context.arc(targetSize / 2, targetSize / 2, targetSize / 2, 0, Math.PI * 2);
    context.closePath();
    context.clip();
    context.drawImage(
      cropImage,
      drawX * factor,
      drawY * factor,
      scaledWidth * factor,
      scaledHeight * factor
    );
    context.restore();

    return canvas.toDataURL('image/png');
  };

  const saveAvatar = async () => {
    avatarError = '';
    avatarSuccess = '';

    if (!$sessionStore.userId || !selectedImageSrc) {
      avatarError = 'Please select a profile image first.';
      return;
    }

    isAvatarSaving = true;

    try {
      const dataUrl = buildCroppedAvatarDataUrl();
      const response = await fetch(`/api/users/${$sessionStore.userId}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          action: 'avatar',
          image: {
            dataUrl,
            filename: selectedImageName || 'profile.png',
            mimeType: 'image/png',
            sizeBytes: Math.round((dataUrl.length * 3) / 4)
          }
        })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to save profile image.');
      }

      currentAvatarUrl = payload.user.avatarUrl ?? '';
      sessionStore.set({
        ...$sessionStore,
        avatarUrl: payload.user.avatarUrl ?? ''
      });
      avatarSuccess = 'Profile image saved successfully.';
      closeModal();
      clearCropState();
    } catch (error) {
      avatarError = error instanceof Error ? error.message : 'Unable to save profile image.';
    } finally {
      isAvatarSaving = false;
    }
  };

  const saveProfile = async () => {
    saveError = '';
    saveSuccess = '';

    if (!$sessionStore.userId) {
      saveError = 'Unable to identify the current user.';
      return;
    }

    if (!profile.firstName.trim() || !profile.email.trim()) {
      saveError = 'First name and email are required.';
      return;
    }

    isSaving = true;

    try {
      const response = await fetch(`/api/users/${$sessionStore.userId}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          action: 'edit',
          firstName: profile.firstName.trim(),
          lastName: profile.lastName.trim() || null,
          title: profile.title.trim() || null,
          email: profile.email.trim(),
          phone: profile.phone.trim() || '',
          role: $sessionStore.role
        })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to save profile.');
      }

      sessionStore.set({
        ...$sessionStore,
        email: payload.user.email,
        phone: payload.user.phone,
        userName: [payload.user.firstName, payload.user.lastName].filter(Boolean).join(' '),
        title: payload.user.title ?? '',
        avatarUrl: payload.user.avatarUrl ?? $sessionStore.avatarUrl
      });

      profile = {
        ...profile,
        firstName: payload.user.firstName,
        lastName: payload.user.lastName ?? '',
        title: payload.user.title ?? '',
        email: payload.user.email,
        phone: payload.user.phone ?? ''
      };
      saveSuccess = 'Profile saved successfully.';
    } catch (error) {
      saveError = error instanceof Error ? error.message : 'Unable to save profile.';
    } finally {
      isSaving = false;
    }
  };

  const handleCancel = async () => {
    resetProfile();
    await goto('/dashboard');
  };
</script>

<svelte:window on:keydown={handleEscape} on:pointermove={handlePointerMove} on:pointerup={stopDrag} on:pointercancel={stopDrag} />

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <section class="rounded-[14px] border border-border bg-surface p-[24px] sm:p-[28px] lg:p-[34px]">
    <div class="profile-edit-grid">
      <div class="space-y-[18px]">
        <div class="grid gap-[18px] md:grid-cols-2">
          <label class="field-group">
            <span>First Name*</span>
            <input bind:value={profile.firstName} />
          </label>

          <label class="field-group">
            <span>Last Name</span>
            <input bind:value={profile.lastName} />
          </label>

          <label class="field-group">
            <span>Title</span>
            <input bind:value={profile.title} />
          </label>

          <label class="field-group">
            <span>Email*</span>
            <input bind:value={profile.email} />
          </label>
        </div>

        <div class="flex flex-col gap-[12px] sm:flex-row sm:items-center">
          <button type="button" class="profile-action-primary" disabled={isSaving} on:click={saveProfile}>
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button type="button" class="profile-action-secondary" on:click={handleCancel}>Cancel</button>
        </div>
        {#if saveError}
          <p class="text-[14px] font-medium text-[#dc2626]">{saveError}</p>
        {/if}
        {#if saveSuccess}
          <p class="text-[14px] font-medium text-[#1d9a64]">{saveSuccess}</p>
        {/if}
        {#if avatarError && photoStep === 'closed'}
          <p class="text-[14px] font-medium text-[#dc2626]">{avatarError}</p>
        {/if}
        {#if avatarSuccess}
          <p class="text-[14px] font-medium text-[#1d9a64]">{avatarSuccess}</p>
        {/if}
      </div>

      <div class="profile-avatar-panel">
        <div class="profile-avatar-shell">
          <div class="profile-avatar-circle">
            {#if currentAvatarUrl}
              <img src={currentAvatarUrl} alt="Profile" class="h-full w-full rounded-full object-cover" />
            {:else}
              <svg viewBox="0 0 24 24" class="h-[78px] w-[78px] fill-current text-[#5e6a7f]">
                <path d="M12 12a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Zm0 2c-4.08 0-7.5 2.2-7.5 4.83 0 .37.3.67.67.67h13.66c.37 0 .67-.3.67-.67C19.5 16.2 16.08 14 12 14Z"></path>
              </svg>
            {/if}
          </div>
          <button type="button" class="profile-avatar-plus" aria-label="Upload profile image" on:click={openUpload}>
            +
          </button>
        </div>
        <p class="mt-[14px] text-center text-[14px] text-muted">JPG or PNG no larger than 5 MB</p>
      </div>
    </div>
  </section>

  <input
    bind:this={fileInput}
    type="file"
    accept="image/png,image/jpeg,image/jpg,image/webp"
    class="sr-only"
    on:change={handleFileInput}
  />

  {#if photoStep === 'upload'}
    <div class="modal-scrim">
      <button type="button" class="modal-backdrop" aria-label="Close upload photo modal" on:click={closeAndResetModal}></button>
      <div class="modal-card max-w-[648px]" role="dialog" aria-modal="true" tabindex="-1" on:click|stopPropagation>
        <div class="mb-[22px] flex items-center justify-between gap-4">
          <h3 class="text-[28px] font-bold text-text">Upload Photo</h3>
          <button type="button" class="close-btn" on:click={closeAndResetModal}>×</button>
        </div>

        <div
          role="button"
          tabindex="0"
          aria-label="Drop profile image here or click Upload to browse"
          class:dragging={isDraggingOver}
          class="upload-stage"
          on:dragenter|preventDefault={() => (isDraggingOver = true)}
          on:dragover|preventDefault={() => (isDraggingOver = true)}
          on:dragleave|preventDefault={() => (isDraggingOver = false)}
          on:drop={handleDrop}
        >
          <button
            type="button"
            class="upload-avatar-trigger mx-auto flex h-[132px] w-[132px] items-center justify-center overflow-hidden rounded-full bg-[linear-gradient(135deg,#6a7cf5,#1fc1f4)] text-[38px] font-bold text-white"
            aria-label="Choose profile photo"
            on:click={triggerFilePicker}
          >
            {#if currentAvatarUrl}
              <img src={currentAvatarUrl} alt="Current profile" class="h-full w-full object-cover" />
            {:else}
              {profileInitials.toUpperCase()}
            {/if}
          </button>
          <p class="mt-[20px] text-[18px] font-semibold text-text">Drag and drop your photo here</p>
          <p class="mt-[8px] text-[14px] text-muted">PNG or JPG up to 5MB</p>

          <div class="mt-[22px] flex items-center justify-center gap-[12px]">
            <button type="button" class="btn-primary" on:click={triggerFilePicker}>Upload</button>
            <button type="button" class="btn-secondary" on:click={closeAndResetModal}>Cancel</button>
          </div>

          {#if avatarError}
            <p class="mt-[14px] text-[14px] font-medium text-[#dc2626]">{avatarError}</p>
          {/if}
        </div>
      </div>
    </div>
  {/if}

  {#if photoStep === 'crop'}
    <div class="modal-scrim">
      <button type="button" class="modal-backdrop" aria-label="Close crop photo modal" on:click={closeAndResetModal}></button>
      <div class="modal-card modal-card--dark max-w-[770px]" role="dialog" aria-modal="true" tabindex="-1" on:click|stopPropagation>
        <div class="mb-[16px] mt-[6px] flex items-center justify-end gap-4">
          <button type="button" class="close-btn close-btn--light" on:click={closeAndResetModal}>×</button>
        </div>

        <div class="crop-stage">
          <div bind:this={cropViewport} class="crop-frame">
            <div class="crop-overlay"></div>
            {#if selectedImageSrc}
              <img
                bind:this={cropImage}
                src={selectedImageSrc}
                alt="Profile crop preview"
                class:cursor-grabbing={dragActive}
                class="crop-image"
                style={`width:${baseImageWidth * cropScale}px;height:${baseImageHeight * cropScale}px;transform:translate(${cropX}px, ${cropY}px);`}
                on:load={handleCropImageLoad}
                on:pointerdown={startDrag}
                draggable="false"
              />
              <div class="reposition-pill">
                <span class="reposition-pill__icon" aria-hidden="true">
                  <svg viewBox="0 0 20 20" class="h-[18px] w-[18px] fill-none stroke-current stroke-[1.8]">
                    <path d="M10 2v16"></path>
                    <path d="m6.5 5.5 3.5-3.5 3.5 3.5"></path>
                    <path d="m6.5 14.5 3.5 3.5 3.5-3.5"></path>
                    <path d="M2 10h16"></path>
                    <path d="m5.5 6.5-3.5 3.5 3.5 3.5"></path>
                    <path d="m14.5 6.5 3.5 3.5-3.5 3.5"></path>
                  </svg>
                </span>
                <span>Drag to Reposition</span>
              </div>
            {/if}
          </div>

          <div class="mt-[22px] flex items-center justify-center gap-[16px]">
            <button type="button" class="zoom-btn zoom-btn--dark" on:click={decreaseZoom}>−</button>
            <div class="zoom-track">
              <div class="zoom-track__fill" style={`width:${sliderPercentValue}%;`}></div>
              <div class="zoom-track__thumb" style={`left:${sliderPercentValue}%;`}></div>
              <input
                type="range"
                min="1"
                max="2.4"
                step="0.01"
                bind:value={cropScale}
                class="zoom-range"
                aria-label="Zoom profile photo"
                on:input={() => updateZoom(cropScale)}
              />
            </div>
            <button type="button" class="zoom-btn zoom-btn--dark" on:click={increaseZoom}>+</button>
          </div>
        </div>

        <div class="mt-[18px] flex items-center justify-center gap-[12px]">
          <button type="button" class="btn-secondary btn-secondary--dark" on:click={closeAndResetModal}>Cancel</button>
          <button type="button" class="btn-primary" disabled={isAvatarSaving} on:click={saveAvatar}>
            {isAvatarSaving ? 'Saving...' : 'Save'}
          </button>
        </div>

        {#if avatarError}
          <p class="mt-[14px] text-center text-[14px] font-medium text-[#f87171]">{avatarError}</p>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .field-group {
    display: block;
  }

  .field-group span {
    display: block;
    margin-bottom: 10px;
    color: var(--color-text);
    font-size: 14px;
    font-weight: 400;
  }

  .field-group input {
    height: 54px;
    width: 100%;
    border-radius: 12px;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    padding: 0 16px;
    color: var(--color-text);
    font-size: 16px;
    outline: none;
  }

  .modal-scrim {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(10, 18, 30, 0.52);
    padding: 24px;
  }

  .modal-card {
    position: relative;
    z-index: 1;
    width: 100%;
    border-radius: 18px;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    padding: 28px;
    box-shadow: 0 24px 64px rgba(15, 23, 42, 0.2);
  }

  .modal-backdrop {
    position: absolute;
    inset: 0;
    background: transparent;
  }

  .modal-card--dark {
    background: #2a3446;
    border-color: rgba(255, 255, 255, 0.06);
    box-shadow: 0 24px 64px rgba(5, 9, 18, 0.4);
  }

  .close-btn {
    display: inline-flex;
    height: 38px;
    width: 38px;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    color: var(--color-text);
    font-size: 30px;
    line-height: 1;
  }

  .close-btn--light {
    color: white;
  }

  .upload-stage {
    border-radius: 16px;
    border: 1px dashed var(--color-border);
    background: var(--color-surface-elevated);
    padding: 34px 20px;
    text-align: center;
    transition: border-color 0.18s ease, background-color 0.18s ease;
  }

  .upload-stage.dragging {
    border-color: #2876f6;
    background: rgba(40, 118, 246, 0.05);
  }

  .upload-avatar-trigger {
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .upload-avatar-trigger:hover {
    transform: translateY(-1px);
    box-shadow: 0 10px 24px rgba(40, 118, 246, 0.18);
  }

  .crop-stage {
    padding: 0 0 8px;
  }

  .crop-frame {
    position: relative;
    display: flex;
    height: min(52vw, 470px);
    min-height: 290px;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.08);
    user-select: none;
  }

  .crop-overlay {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    background:
      radial-gradient(circle at center, transparent 0 36%, rgba(255, 255, 255, 0.12) 36.3%, rgba(255, 255, 255, 0.12) 36.7%, transparent 37%),
      radial-gradient(circle at center, transparent 0 36%, rgba(17, 24, 39, 0.55) 36.2%, rgba(17, 24, 39, 0.55) 100%);
  }

  .crop-image {
    position: absolute;
    z-index: 1;
    max-width: none;
    max-height: none;
    cursor: grab;
    touch-action: none;
  }

  .crop-image.cursor-grabbing {
    cursor: grabbing;
  }

  .reposition-pill {
    position: absolute;
    z-index: 3;
    left: 50%;
    top: 50%;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    transform: translate(-50%, -50%);
    border-radius: 12px;
    background: rgba(26, 32, 44, 0.72);
    padding: 10px 18px;
    color: white;
    font-size: 16px;
    font-weight: 500;
    pointer-events: none;
  }

  .reposition-pill__icon {
    display: inline-flex;
    height: 20px;
    width: 20px;
    align-items: center;
    justify-content: center;
    color: white;
  }

  .zoom-btn,
  .btn-primary,
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    font-weight: 600;
  }

  .zoom-btn {
    height: 42px;
    width: 42px;
    border: 1px solid var(--color-border);
    color: var(--color-text);
    font-size: 22px;
  }

  .zoom-btn--dark {
    border-color: transparent;
    background: transparent;
    color: white;
    font-size: 34px;
  }

  .zoom-track {
    position: relative;
    width: min(58vw, 460px);
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    overflow: visible;
  }

  .zoom-track__fill {
    height: 100%;
    border-radius: 999px;
    background: #2876f6;
  }

  .zoom-track__thumb {
    position: absolute;
    top: 50%;
    z-index: 2;
    height: 28px;
    width: 28px;
    transform: translate(-50%, -50%);
    border-radius: 999px;
    background: radial-gradient(circle at 35% 35%, #5aa3ff 0%, #2876f6 58%, #1f5fce 100%);
    border: 3px solid rgba(255, 255, 255, 0.9);
    box-shadow:
      0 0 0 6px rgba(40, 118, 246, 0.14),
      0 8px 18px rgba(40, 118, 246, 0.28);
    pointer-events: none;
  }

  .zoom-range {
    position: absolute;
    inset: -10px 0;
    z-index: 3;
    width: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .btn-primary {
    height: 48px;
    min-width: 110px;
    padding: 0 22px;
    background: #2876f6;
    color: white;
  }

  .btn-secondary {
    height: 48px;
    min-width: 110px;
    padding: 0 22px;
    border: 1px solid var(--color-border);
    color: var(--color-text);
  }

  .btn-secondary--dark {
    border: 2px solid #2876f6;
    color: white;
    background: transparent;
  }

  .profile-edit-grid {
    display: grid;
    gap: 28px;
    align-items: start;
  }

  .profile-avatar-panel {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding-top: 12px;
  }

  .profile-avatar-shell {
    position: relative;
    display: inline-flex;
  }

  .profile-avatar-circle {
    display: flex;
    height: 132px;
    width: 132px;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 999px;
    background: #4e5b70;
  }

  .profile-avatar-plus {
    position: absolute;
    bottom: 6px;
    right: -4px;
    display: inline-flex;
    height: 38px;
    width: 38px;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    background: #2876f6;
    color: white;
    font-size: 28px;
    line-height: 1;
  }

  .profile-action-primary,
  .profile-action-secondary {
    display: inline-flex;
    min-height: 40px;
    min-width: 74px;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    padding: 10px 22px;
    font-size: 14px;
    font-weight: 500;
  }

  .profile-action-primary:disabled {
    opacity: 0.8;
    cursor: not-allowed;
  }

  .profile-action-primary {
    background: #2876f6;
    color: white;
  }

  .profile-action-secondary {
    border: 2px solid #2876f6;
    color: #2876f6;
    background: transparent;
  }

  @media (min-width: 960px) {
    .profile-edit-grid {
      grid-template-columns: minmax(0, 1fr) 280px;
    }
  }

  @media (max-width: 640px) {
    .modal-scrim {
      padding: 14px;
    }

    .modal-card {
      padding: 18px;
      border-radius: 16px;
    }

    .crop-frame {
      min-height: 280px;
    }

    .reposition-pill {
      padding: 8px 14px;
      font-size: 14px;
    }

    .zoom-track {
      width: min(52vw, 260px);
    }
  }
</style>
