{
  const code = document.querySelector('#playground-code');
  const player = new HPlayer(
    document.querySelector('#playground-video'),
    document.querySelector('#playground-player'),
    { basic: { source: 'assets/demo.mp4' }, ui_configuration: { addBigPlayButton: true } }
  );
  setupSourceWorkbench(player, (source) => {
    code.textContent = `const player = new HPlayer(video, container, {
  basic: { source: ${JSON.stringify(source)} },
  ui_configuration: { addBigPlayButton: true }
});
await player.init_();
// When removing the player: await player.destroy();`;
  });
}
