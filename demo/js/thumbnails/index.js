const options = {
  basic: {
    source: 'assets/demo.mp4',
    poster: 'assets/demo-poster.jpg'
  },
  ui_configuration: {
    controlPanelElements: [
      'play_pause', 'time_and_duration', 'spacer', 'mute', 'volume', 'fullscreen'
    ]
  },
  advanced_features: [
    {
      name: 'thumbnails',
      visible: true,
      data: [{ debounce_delay: 100 }]
    }
  ]
};
