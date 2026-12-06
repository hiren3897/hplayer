const options = {
  basic: {
    source: 'assets/demo.mp4'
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
        title: 'Alternate test pattern',
        url: 'redirect2.html',
        thumbnail: 'assets/demo-poster.jpg'
      }
    }
  ]
};
