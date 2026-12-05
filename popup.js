const box = document.getElementById('pitch');

browser.storage.local.get({ pitchFollowsSpeed: true }).then((s) => {
  box.checked = s.pitchFollowsSpeed !== false;
});

box.addEventListener('change', () => {
  browser.storage.local.set({ pitchFollowsSpeed: box.checked });
});
