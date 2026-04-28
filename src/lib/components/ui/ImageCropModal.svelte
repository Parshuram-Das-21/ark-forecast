<script lang="ts">
  let {
    open = false,
    imageSrc = '',
    imageName = 'image.png',
    saving = false,
    onCancel = () => {},
    onSave = (_payload: {
      dataUrl: string;
      filename: string;
      mimeType: string;
      sizeBytes: number;
    }) => {}
  } = $props<{
    open?: boolean;
    imageSrc?: string;
    imageName?: string;
    saving?: boolean;
    onCancel?: () => void;
    onSave?: (payload: {
      dataUrl: string;
      filename: string;
      mimeType: string;
      sizeBytes: number;
    }) => void;
  }>();

  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

  let cropScale = $state(1);
  let cropX = $state(0);
  let cropY = $state(0);
  let dragActive = $state(false);
  let dragStartX = 0;
  let dragStartY = 0;
  let cropStartX = 0;
  let cropStartY = 0;
  let cropViewport = $state<HTMLDivElement | null>(null);
  let cropImage = $state<HTMLImageElement | null>(null);
  let baseImageWidth = $state(0);
  let baseImageHeight = $state(0);
  let sliderPercentValue = $state(0);
  let previousImageSrc = '';
  const CROP_INSET_X = 0.18;
  const CROP_INSET_Y = 0.1;

  $effect(() => {
    if (open && imageSrc && imageSrc !== previousImageSrc) {
      previousImageSrc = imageSrc;
      cropScale = 1;
      cropX = 0;
      cropY = 0;
      baseImageWidth = 0;
      baseImageHeight = 0;
    }
  });

  $effect(() => {
    sliderPercentValue = clamp(((cropScale - 1) / 1.4) * 100, 0, 100);
  });

  $effect(() => {
    if (open && cropViewport && cropImage && cropImage.complete) {
      queueMicrotask(() => {
        fitImageToViewport();
      });
    }
  });

  const handleEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      onCancel();
    }
  };

  const getCropBounds = () => {
    if (!cropViewport) return null;

    const viewportRect = cropViewport.getBoundingClientRect();
    const cropLeft = viewportRect.width * CROP_INSET_X;
    const cropTop = viewportRect.height * CROP_INSET_Y;
    const cropWidth = viewportRect.width * (1 - CROP_INSET_X * 2);
    const cropHeight = viewportRect.height * (1 - CROP_INSET_Y * 2);

    return {
      viewportRect,
      cropLeft,
      cropTop,
      cropWidth,
      cropHeight
    };
  };

  const fitImageToViewport = () => {
    if (!cropViewport || !cropImage || !cropImage.naturalWidth || !cropImage.naturalHeight) {
      return;
    }

    const cropBounds = getCropBounds();

    if (!cropBounds) return;

    const fitScale = Math.max(
      cropBounds.cropWidth / cropImage.naturalWidth,
      cropBounds.cropHeight / cropImage.naturalHeight
    );
    baseImageWidth = cropImage.naturalWidth * fitScale;
    baseImageHeight = cropImage.naturalHeight * fitScale;
    cropX = 0;
    cropY = 0;
    cropScale = 1.02;
  };

  const clampCropPosition = () => {
    if (!cropViewport || !baseImageWidth || !baseImageHeight) return;

    const cropBounds = getCropBounds();

    if (!cropBounds) return;

    const scaledWidth = baseImageWidth * cropScale;
    const scaledHeight = baseImageHeight * cropScale;
    const maxOffsetX = Math.max(0, (scaledWidth - cropBounds.cropWidth) / 2);
    const maxOffsetY = Math.max(0, (scaledHeight - cropBounds.cropHeight) / 2);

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

  const startDrag = (event: PointerEvent) => {
    if (!imageSrc) return;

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

  const buildCroppedDataUrl = () => {
    if (!cropViewport || !cropImage || !imageSrc || !baseImageWidth || !baseImageHeight || !cropImage.naturalWidth || !cropImage.naturalHeight) {
      throw new Error('No image selected.');
    }

    const cropBounds = getCropBounds();

    if (!cropBounds) {
      throw new Error('Unable to process the selected image.');
    }

    const scaledWidth = baseImageWidth * cropScale;
    const scaledHeight = baseImageHeight * cropScale;
    const drawX = (cropBounds.viewportRect.width - scaledWidth) / 2 + cropX;
    const drawY = (cropBounds.viewportRect.height - scaledHeight) / 2 + cropY;
    const targetWidth = 900;
    const targetHeight = 1200;
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('Unable to process the selected image.');
    }

    const factorX = targetWidth / cropBounds.cropWidth;
    const factorY = targetHeight / cropBounds.cropHeight;

    context.clearRect(0, 0, targetWidth, targetHeight);
    context.drawImage(
      cropImage,
      (drawX - cropBounds.cropLeft) * factorX,
      (drawY - cropBounds.cropTop) * factorY,
      scaledWidth * factorX,
      scaledHeight * factorY
    );
    return canvas.toDataURL('image/png');
  };

  const saveCroppedImage = () => {
    const dataUrl = buildCroppedDataUrl();
    onSave({
      dataUrl,
      filename: imageName || 'property-image.png',
      mimeType: 'image/png',
      sizeBytes: Math.round((dataUrl.length * 3) / 4)
    });
  };
</script>

<svelte:window onkeydown={handleEscape} onpointermove={handlePointerMove} onpointerup={stopDrag} onpointercancel={stopDrag} />

{#if open}
  <div class="modal-scrim">
    <button type="button" class="modal-backdrop" aria-label="Close image crop modal" onclick={onCancel}></button>
    <div class="modal-card max-w-[770px]" role="dialog" aria-modal="true" tabindex="-1" onclick={(e) => e.stopPropagation()}>
      <div class="mb-[16px] mt-[6px] flex items-center justify-end gap-4">
        <button type="button" class="close-btn" onclick={onCancel}>×</button>
      </div>

      <div class="crop-stage">
        <div bind:this={cropViewport} class="crop-frame">
          <div class="crop-overlay"></div>
          {#if imageSrc}
            <img
              bind:this={cropImage}
              src={imageSrc}
              alt="Crop preview"
              class:cursor-grabbing={dragActive}
              class="crop-image"
              style={`width:${baseImageWidth * cropScale}px;height:${baseImageHeight * cropScale}px;transform:translate(${cropX}px, ${cropY}px);`}
              onload={handleCropImageLoad}
              onpointerdown={startDrag}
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
          <button type="button" class="zoom-btn" onclick={decreaseZoom}>−</button>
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
              aria-label="Zoom image"
              oninput={() => updateZoom(cropScale)}
            />
          </div>
          <button type="button" class="zoom-btn" onclick={increaseZoom}>+</button>
        </div>
      </div>

      <div class="mt-[18px] flex items-center justify-center gap-[12px]">
        <button type="button" class="btn-secondary" onclick={onCancel}>Cancel</button>
        <button type="button" class="btn-primary" disabled={saving} onclick={saveCroppedImage}>
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  :global(:root) {
    --crop-dim: rgba(200, 210, 225, 0.78);
    --crop-frame-bg: #dde4f0;
    --crop-border: rgba(0, 0, 0, 0.13);
  }

  :global(:root.dark) {
    --crop-dim: rgba(10, 15, 28, 0.52);
    --crop-frame-bg: rgba(255, 255, 255, 0.06);
    --crop-border: rgba(255, 255, 255, 0.18);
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

  .modal-backdrop {
    position: absolute;
    inset: 0;
    background: transparent;
  }

  .modal-card {
    position: relative;
    z-index: 1;
    width: 100%;
    max-height: calc(100vh - 48px);
    overflow-y: auto;
    border-radius: 18px;
    padding: 28px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    box-shadow: 0 24px 64px rgba(5, 9, 18, 0.18);
  }

  .close-btn {
    display: inline-flex;
    height: 38px;
    width: 38px;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    font-size: 30px;
    line-height: 1;
    color: var(--color-text);
  }

  .crop-stage {
    padding: 0 0 8px;
  }

  .crop-frame {
    position: relative;
    display: flex;
    height: min(54vh, 520px);
    min-height: 340px;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 4px;
    background: var(--crop-frame-bg);
    user-select: none;
  }

  .crop-overlay {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    background-size:
      100% 10%,
      100% 10%,
      18% 80%,
      18% 80%;
    background-position:
      top center,
      bottom center,
      left center,
      right center;
    background-repeat: no-repeat;
    background-image:
      linear-gradient(var(--crop-dim), var(--crop-dim)),
      linear-gradient(var(--crop-dim), var(--crop-dim)),
      linear-gradient(var(--crop-dim), var(--crop-dim)),
      linear-gradient(var(--crop-dim), var(--crop-dim));
  }

  .crop-overlay::after {
    content: '';
    position: absolute;
    left: 18%;
    right: 18%;
    top: 10%;
    bottom: 10%;
    border: 1px solid var(--crop-border);
    background: transparent;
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
    font-size: 15px;
    font-weight: 600;
    transition: transform 0.18s ease, opacity 0.18s ease, border-color 0.18s ease, background-color 0.18s ease;
  }

  .zoom-btn {
    height: 34px;
    width: 34px;
    font-size: 20px;
    line-height: 1;
    color: var(--color-text);
  }

  .zoom-track {
    position: relative;
    width: min(100%, 520px);
    height: 32px;
  }

  .zoom-range {
    position: absolute;
    inset: 0;
    width: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .zoom-track::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 4px;
    transform: translateY(-50%);
    border-radius: 999px;
    background: var(--color-border);
  }

  .zoom-track__fill {
    position: absolute;
    left: 0;
    top: 50%;
    height: 4px;
    transform: translateY(-50%);
    border-radius: 999px;
    background: linear-gradient(90deg, #2f80ff, #29b7ff);
  }

  .zoom-track__thumb {
    position: absolute;
    top: 50%;
    height: 22px;
    width: 22px;
    transform: translate(-50%, -50%);
    border-radius: 999px;
    background: linear-gradient(180deg, #3e8cff 0%, #1e73ff 100%);
    border: 2px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 0 0 4px rgba(46, 120, 255, 0.18), 0 6px 16px rgba(5, 10, 22, 0.38);
    pointer-events: none;
  }

  .btn-primary {
    min-height: 48px;
    min-width: 92px;
    border: 1px solid transparent;
    background: var(--card-blue);
    padding: 12px 22px;
    color: white;
  }

  .btn-secondary {
    min-height: 48px;
    min-width: 92px;
    border: 1px solid var(--card-blue);
    padding: 12px 22px;
    color: var(--card-blue);
    background: transparent;
  }

  @media (max-width: 640px) {
    .modal-scrim {
      padding: 12px;
    }

    .modal-card {
      padding: 18px;
    }

    .crop-frame {
      height: min(48vh, 380px);
      min-height: 280px;
    }

    .reposition-pill {
      padding: 9px 14px;
      font-size: 14px;
    }

    .zoom-track {
      width: min(100%, 280px);
    }
  }
</style>
