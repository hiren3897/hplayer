const options = {
  basic: {
    source: 'assets/demo.mp4',
    poster: 'assets/demo-poster.jpg'
  },
  advanced_features: [
    {
      name: 'playlist',
      visible: true,
      data: {
        withPlaylist: true,
        withNextVideoPopup: true,
        loop: true,
        auto_second: 5,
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
    }
  ]
};
