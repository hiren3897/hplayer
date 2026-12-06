setupSourceWorkbench(hplayer, (source) => {
  const safeSource = JSON.stringify(source).replace(/</g, '\\u003c');
  document.querySelector('#integration-code').textContent = `<link rel="stylesheet" href="css/index.css">
<div id="player">
  <video id="video" playsinline></video>
</div>
<script src="js/HPlayer.bundle.js"><\/script>
<script>
  const player = new HPlayer(
    document.querySelector('#video'),
    document.querySelector('#player'),
    { basic: { source: ${safeSource} } }
  );
  player.init_().catch(console.error);
  // When removing the player: await player.destroy();
<\/script>`;
  document.querySelector('[data-copy-target="integration-code"]').disabled = false;
});
