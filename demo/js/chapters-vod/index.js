const options = {
  basic: {
    source: 'assets/demo.mp4',
    chaptersData: {
      url: 'assets/demo-chapters.vtt',
      lang: 'en'
    }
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
      name: 'chapters_vod',
      visible: true,
      data: {
        chapterMarkerColor: '#ff0017'
      }
    }
  ]
};
