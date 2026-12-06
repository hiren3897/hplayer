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
      name: 'express_mode',
      visible: true,
      data: {
        begin: '5%',
        express_speed: 3.5,
        end: '15%'
      }
    }
  ]
};
