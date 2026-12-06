const options = {
  basic: {
    source: 'assets/demo.mp4',
    poster: 'assets/demo-poster.jpg'
  },
  ui_configuration: {
    enableTooltips: true,
  },
  advanced_features: [
    {
      name: 'custom_buttons',
      visible: true,
      data: [
        {
          buttonInfo: {
            name: 'MyCustomButton',
            iconName: 'transcribe', // material UI icons reference only https://fonts.google.com/icons
            color: 'white',
            cssClass: 'my-custom-button' // should be inherited in like: ".shaka-video-container .my-custom-button"
          },
          onEventType: 'click',
          onEventTypeHandler: () => {
            const notificationConfig = {
              title: 'Success',
              style: 'h_player-notification-success',
              message: 'Hello! From custom button',
              actions: ['close'],
              seconds: 5
            };
            hplayer.showNotification(notificationConfig);
          }
        },
        {
          buttonInfo: {
            name: 'MyCustomButton2',
            iconName: 'download', // material UI icons reference only https://fonts.google.com/icons
            color: 'green',
            cssClass: 'my-custom-button2' // should be inherited in like: ".shaka-video-container .my-custom-button"
          },
          onEventType: 'click',
          onEventTypeHandler: () => {
            const notificationConfig = {
              title: 'Success',
              style: 'h_player-notification-success',
              message: 'Hello! From custom button 2',
              actions: ['close'],
              seconds: 5
            };
            hplayer.showNotification(notificationConfig);
          }
        }
      ]
    }
  ]
};
