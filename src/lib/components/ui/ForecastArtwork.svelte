<script lang="ts">
  export let icon: 'sunny' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'cyclone' = 'sunny';
</script>

<div class="forecast-art">
  {#if icon === 'sunny'}
    <svg viewBox="0 0 96 96" class="h-[84px] w-[84px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.18)]">
      <defs>
        <radialGradient id="forecast-sun-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff8ba"></stop>
          <stop offset="100%" stop-color="#ffc62b"></stop>
        </radialGradient>
      </defs>
      <circle cx="48" cy="48" r="20" fill="url(#forecast-sun-core)"></circle>
      <g stroke="#ffbe22" stroke-width="4" stroke-linecap="round">
        <path d="M48 8v14"></path>
        <path d="M48 74v14"></path>
        <path d="M8 48h14"></path>
        <path d="M74 48h14"></path>
        <path d="m19.7 19.7 9.5 9.5"></path>
        <path d="m66.8 66.8 9.5 9.5"></path>
        <path d="m76.3 19.7-9.5 9.5"></path>
        <path d="m29.2 66.8-9.5 9.5"></path>
      </g>
    </svg>
  {:else if icon === 'partly'}
    <svg viewBox="0 0 124 96" class="h-[84px] w-[104px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.18)]">
      <defs>
        <radialGradient id="forecast-partly-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff7b5"></stop>
          <stop offset="100%" stop-color="#ffbf1f"></stop>
        </radialGradient>
        <linearGradient id="forecast-cloud" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"></stop>
          <stop offset="100%" stop-color="#dfeeff"></stop>
        </linearGradient>
      </defs>
      <g transform="translate(10 0)">
        <circle cx="38" cy="32" r="18" fill="url(#forecast-partly-sun)"></circle>
        <g stroke="#ffbe22" stroke-width="3.4" stroke-linecap="round">
          <path d="M38 6v10"></path>
          <path d="M38 48v10"></path>
          <path d="M12 32h10"></path>
          <path d="M54 32h10"></path>
          <path d="m19 13 7 7"></path>
          <path d="m50 44 7 7"></path>
          <path d="m57 13-7 7"></path>
          <path d="m26 44-7 7"></path>
        </g>
      </g>
      <g fill="url(#forecast-cloud)">
        <circle cx="49" cy="56" r="18"></circle>
        <circle cx="69" cy="49" r="21"></circle>
        <circle cx="88" cy="57" r="16"></circle>
        <rect x="36" y="57" width="66" height="21" rx="10.5"></rect>
      </g>
    </svg>
  {:else if icon === 'cloudy'}
    <svg viewBox="0 0 124 96" class="h-[84px] w-[104px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.18)]">
      <defs>
        <linearGradient id="forecast-cloudy-main" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"></stop>
          <stop offset="100%" stop-color="#deecff"></stop>
        </linearGradient>
      </defs>
      <g fill="url(#forecast-cloudy-main)">
        <circle cx="42" cy="58" r="18"></circle>
        <circle cx="64" cy="49" r="23"></circle>
        <circle cx="88" cy="58" r="17"></circle>
        <rect x="28" y="58" width="78" height="22" rx="11"></rect>
      </g>
      <g opacity="0.35" fill="#d3e5ff">
        <ellipse cx="28" cy="64" rx="18" ry="7"></ellipse>
        <ellipse cx="108" cy="64" rx="14" ry="6"></ellipse>
      </g>
    </svg>
  {:else if icon === 'storm'}
    <svg viewBox="0 0 124 96" class="h-[84px] w-[104px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.22)]">
      <defs>
        <linearGradient id="forecast-storm-cloud" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#dfe8ff"></stop>
          <stop offset="100%" stop-color="#5d647d"></stop>
        </linearGradient>
      </defs>
      <g fill="url(#forecast-storm-cloud)">
        <circle cx="42" cy="54" r="18"></circle>
        <circle cx="64" cy="46" r="23"></circle>
        <circle cx="88" cy="55" r="17"></circle>
        <rect x="28" y="55" width="78" height="22" rx="11"></rect>
      </g>
      <path d="m59 58-10 20h10l-5 14 22-28H65l8-14Z" fill="#66c6ff"></path>
      <g stroke="#8fd4ff" stroke-width="3.2" stroke-linecap="round">
        <path d="M31 76v11"></path>
        <path d="M44 72v13"></path>
        <path d="M88 75v11"></path>
      </g>
    </svg>
  {:else if icon === 'cyclone'}
    <svg viewBox="0 0 124 96" class="h-[84px] w-[104px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.18)]">
      <defs>
        <linearGradient id="forecast-cyclone" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#eff8ff"></stop>
          <stop offset="100%" stop-color="#c4def8"></stop>
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#forecast-cyclone)" stroke-linecap="round">
        <path d="M28 28c25-16 52-7 57 5 4 9-8 18-27 17-19-1-35 8-28 19 8 12 36 10 50-5 11-12 12-26 4-38" stroke-width="8"></path>
        <path d="M38 34c18-12 37-6 40 3 3 6-6 12-18 12-15 0-24 7-20 15 5 8 22 7 31-3 8-8 8-18 3-27" stroke-width="5.5" opacity="0.8"></path>
        <path d="M52 42c9-6 19-3 20 2 2 4-3 7-9 7-7 0-12 3-10 7 2 4 10 4 14-1 4-4 4-9 1-15" stroke-width="3.8" opacity="0.8"></path>
      </g>
    </svg>
  {:else}
    <svg viewBox="0 0 124 96" class="h-[84px] w-[104px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.2)]">
      <defs>
        <linearGradient id="forecast-rain-cloud" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"></stop>
          <stop offset="100%" stop-color="#dfeeff"></stop>
        </linearGradient>
      </defs>
      <g fill="url(#forecast-rain-cloud)">
        <circle cx="42" cy="54" r="18"></circle>
        <circle cx="64" cy="46" r="23"></circle>
        <circle cx="88" cy="55" r="17"></circle>
        <rect x="28" y="55" width="78" height="22" rx="11"></rect>
      </g>
      <g stroke="#9fd7ff" stroke-width="3.4" stroke-linecap="round">
        <path d="M36 76v13"></path>
        <path d="M50 72v13"></path>
        <path d="M64 76v13"></path>
        <path d="M78 72v13"></path>
        <path d="M92 76v13"></path>
      </g>
    </svg>
  {/if}
</div>
