
const getMp4Urls = async() => {
  // Configure a service with the expected files_by_lang response before using this demo.
  const responsePhp = await fetch('https://example.invalid/custom-audio-languages');
  if (!responsePhp.ok) {
    throw new Error(`Unable to load custom audio demo data: ${responsePhp.status}`);
  }
  const data = await responsePhp.json();
  const files = [];
  for (const lang of Object.entries(data.files_by_lang)) {
    files.push({
      code: lang[0],
      url: lang[1].mp4['1080'],
      default: lang[0] === 'en'
    });
  }
  return files;
};
let options = {};
getMp4Urls().then(data => {
  options = {
    basic: {
      source: data[1].url,
    },
    advanced_features: [
      {
        name: 'custom_audio_languages',
        visible: true,
        data: data
      }
    ]
  };
}).catch(error => console.error('Configure the custom audio demo endpoint:', error));
