const options = {
  basic: {
    source: 'assets/demo.mp4',
    poster: 'assets/demo-poster.jpg'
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
    statisticsList: [
      'width',
      'height',
      'corruptedFrames',
      'decodedFrames',
      'droppedFrames',
      'drmTimeSeconds',
      'licenseTime',
      'liveLatency',
      'loadLatency',
      'bufferingTime',
      'manifestTimeSeconds',
      'estimatedBandwidth',
      'streamBandwidth',
      'maxSegmentDuration',
      'pauseTime',
      'playTime',
      'completionPercent',
    ],
    overflowMenuButtons: [
      'statistics',
    ],
  }
};
