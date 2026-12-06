const options = {
  basic: {
    source: 'assets/demo.mp4',
    poster: 'assets/demo-poster.jpg'
  },
  ui_configuration: {
    controlPanelElements: ['play_pause', 'mute']
  },
  advanced_features: [
    {
      name: 'switch_channels',
      visible: true,
      data: {
        ui: 'list',
        channels: [
          { name: 'Test pattern', source: 'assets/demo.mp4', logo: 'assets/demo-poster.jpg' },
          { name: 'Alternate pattern', source: 'assets/demo-alt.mp4', logo: 'assets/demo-poster.jpg' }
        ]
      }
    }
  ]
};
