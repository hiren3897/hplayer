const options = {
  basic: {
    source: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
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
      'fullscreen'
    ]
  },
  advanced_features: [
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
    }
  ]
};
