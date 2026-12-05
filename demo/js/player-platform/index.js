const options = {
  basic: {
    poster: 'https://picsum.photos/640/360',
    videoId: 'playerPlatform:20210901_33951609_00000HR',
  },
  h_player_configurations: {
    player_platform: {
      // Replace these placeholders with your own service configuration.
      endpoint: 'https://example.invalid/video/info',
      publicKey: 'YOUR_PUBLIC_KEY',
      hash: 'YOUR_HASH',
      expiresAt: 'YOUR_EXPIRY',
    },
  },
  ui_configuration: {
    addBigPlayButton: true,
    controlPanelElements: [
      'play_pause',
      'time_and_duration',
      'spacer',
      'mute',
      'volume',
      'fullscreen',
      'overflow_menu'
    ],
    overflowMenuButtons: [
      'captions',
      'quality',
      'language',
      'picture_in_picture',
      'cast',
      'playback_rate',
    ],
  },
};
