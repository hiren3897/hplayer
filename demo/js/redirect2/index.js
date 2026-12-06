const options = {
  basic: {
    source: 'assets/demo-alt.mp4'
  },
  ui_configuration: {
    controlPanelElements: [
      'play_pause',
      'time_and_duration',
      'spacer',
      'mute',
      'volume',
      'fullscreen'
    ]
  },
  advanced_features: [
    {
      name: 'redirect',
      visible: true,
      data: {
        auto_second: 10,
        title: 'Test pattern',
        url: 'redirect.html',
        thumbnail: 'assets/demo-poster.jpg'
      }
    }
  ]
};
