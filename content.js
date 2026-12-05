// Fixes choppy audio at non-1x playback speeds on YouTube and YouTube Music.
//
// With preservesPitch = true (the browser default), Firefox time-stretches the
// audio to keep the pitch constant. That stretching is what produces the
// choppy / crackling artifacts. With preservesPitch = false the audio is simply
// resampled, which is smooth but changes the pitch along with the speed.

(() => {
  let pitchFollowsSpeed = true; // same default as the Pear Desktop plugin

  const apply = (media) => {
    const preserve = !pitchFollowsSpeed;
    try {
      if ('preservesPitch' in media) {
        if (media.preservesPitch !== preserve) media.preservesPitch = preserve;
      } else if ('mozPreservesPitch' in media) {
        if (media.mozPreservesPitch !== preserve) media.mozPreservesPitch = preserve;
      }
    } catch (_) {
      /* element not ready; the next event will retry */
    }
  };

  const applyToAll = () => {
    document.querySelectorAll('video, audio').forEach(apply);
  };

  // Media events don't bubble, but they can be caught in the capture phase on
  // `document`. That covers elements YouTube creates or swaps later (SPA
  // navigation, ads, song changes) without needing a MutationObserver.
  for (const type of ['loadedmetadata', 'play', 'playing', 'ratechange']) {
    document.addEventListener(
      type,
      (e) => {
        if (e.target instanceof HTMLMediaElement) apply(e.target);
      },
      true
    );
  }

  browser.storage.local.get({ pitchFollowsSpeed: true }).then((s) => {
    pitchFollowsSpeed = s.pitchFollowsSpeed !== false;
    applyToAll();
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.pitchFollowsSpeed) {
      pitchFollowsSpeed = changes.pitchFollowsSpeed.newValue !== false;
      applyToAll();
    }
  });
})();
