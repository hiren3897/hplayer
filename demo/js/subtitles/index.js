const options = {
  basic: {
    source: 'assets/demo.mp4',
  },
  player_configurations: {
    drm: {
      advanced: {
        'com.widevine.alpha': {
          audioRobustness: 'SW_SECURE_CRYPTO',
          videoRobustness: 'SW_SECURE_CRYPTO'
        }
      }
    }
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
