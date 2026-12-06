const options = {
  basic: {
    source: 'https://dash.akamaized.net/akamai/bbb_30fps/bbb_with_tiled_thumbnails.mpd',
    poster: 'assets/demo-poster.jpg',
    chaptersData: {
      url: 'assets/text-track-en.vtt',
      lang: 'en'
    }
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
    castReceiverAppId: 'CC1AD845',
    addBigPlayButton: true,
    controlPanelElements: [
      'play_pause',
      'time_and_duration',
      'spacer',
      'playback_rate',
      'mute',
      'volume',
      'fullscreen',
      'airplay',
      'overflow_menu'
    ],
    overflowMenuButtons: [
      'cast',
      'quality',
    ],
    contextMenuElements: [
      'loop',
      'picture_in_picture',
      'statistics'
    ],
    customContextMenu: true,
    enableTooltips: true,
    playbackRates: [0.5, 0.9, 1.4, 1.95, 2.5, 3.75, 4],
    enableKeyboardPlaybackControls: true
  },
  advanced_features: [
    {
      name: 'backward_button',
      visible: true,
      data: {
        backwardSeconds: 20,
        color: '#f0ea20'
      }
    },
    {
      name: 'forward_button',
      visible: true,
      data: {
        forwardSeconds: 20,
        color: 'yellow'
      },
      position: 3
    },
    {
      name: 'express_mode',
      visible: true,
      data: {
        begin: '5%',
        express_speed: 3.5,
        end: '15%'
      }
    },
    {
      name: 'playlist',
      visible: true,
      data: {
        withPlaylist: true,
        withNextVideoPopup: true,
        loop: true,
        auto_second: 10,
        videos: [
          {
            title: 'Test pattern',
            description: 'A locally hosted sample video.',
            source: 'assets/demo.mp4',
            thumbnail: 'assets/demo-poster.jpg',
            thumbnailOnHover: 'assets/demo-poster.jpg'
          },
          {
            title: 'Test pattern alternate',
            description: 'A second sample with a different color palette.',
            source: 'assets/demo-alt.mp4',
            thumbnail: 'assets/demo-poster.jpg',
            thumbnailOnHover: 'assets/demo-poster.jpg'
          }
        ]
      }
    },
    {
      name: 'thumbnail_track',
      visible: true
    },
    {
      name: 'subtitles',
      visible: true,
      data: [
        {
          url: 'assets/text-track-en.vtt',
          language: 'en',
          mimeType: 'text/vtt'
        },
        {
          url: 'assets/text-track-fr.vtt',
          language: 'fr',
          mimeType: 'text/vtt'
        }
      ]
    },
    {
      name: 'share',
      visible: true,
      data: {
        medias: [
          {
            name: 'facebook',
            contents: {
              url: 'https://www.parenox.com/',
              quote: 'your quotes to share',
              hashtag: '#hiren'
            }
          },
          {
            name: 'twitter',
            contents: {
              url: 'https://www.parenox.com/',
              title: 'hello from hplayer',
              via: 'hiren03',
              hashtags: 'IT, Telecom'
            }
          },
          {
            name: 'reddit',
            contents: {
              url: 'https://www.parenox.com/',
              title: 'hello from hplayer'
            }
          },
          {
            name: 'pinterest',
            contents: {
              url: 'https://www.parenox.com/',
              title: 'hello from hplayer',
              media: 'https://www.parenox.com/parenox-logo.png'
            }
          },
          {
            name: 'linkedin',
            contents: {
              url: 'https://www.parenox.com/'
            }
          },
          {
            name: 'telegram',
            contents: {
              url: 'https://www.parenox.com/',
              title: 'hello from hplayer.'
            }
          },
          {
            name: 'vkontakte',
            contents: {
              url: 'https://www.parenox.com/',
              title: 'hello from hplayer.',
              image: 'https://www.parenox.com/parenox-logo.png',
              comment: 'you comments for the post.'
            }
          },
          {
            name: 'whatsapp',
            contents: {
              url: 'https://www.parenox.com/',
              title: 'hello from hplayer.'
            }
          }
        ]
      }
    },
    {
      name: 'chapters_vod',
      visible: true,
      data: {
        chapterMarkerColor: '#ff0017'
      }
    }
  ]
};
