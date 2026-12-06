const options = {
  basic: {
    source: 'assets/demo.mp4',
  },
  ui_configuration: {
    controlPanelElements: [
      'play_pause',
      'time_and_duration',
      'spacer',
      'mute',
      'volume',
      'fullscreen',
      'overflow_menu'
    ],

  },

  advanced_features: [
    {
      name: 'subtitles',
      visible: true,
      data: [
        {
          url: 'assets/demo-captions-en.vtt',
          language: 'en',
          mimeType: 'text/vtt',
        },
        {
          url: 'assets/demo-captions-fr.vtt',
          language: 'fr',
          mimeType: 'text/vtt',
        }
      ]
    }
  ]
};
