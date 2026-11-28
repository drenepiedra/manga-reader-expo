const { withAndroidManifest } = require('@expo/config-plugins');

// El template de Expo incluye permisos opcionales que esta app no usa. Se
// eliminan del manifiesto y se añaden reglas de "remove" para que ninguna
// librería los vuelva a introducir durante el merge del manifiesto.
const BLOCKED = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_MEDIA_VIDEO',
  'android.permission.READ_MEDIA_AUDIO',
  'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
  'android.permission.MANAGE_EXTERNAL_STORAGE',
];

const blocked = new Set(BLOCKED);

function nameOf(entry) {
  return entry && entry.$ && entry.$['android:name'];
}

function filterPermissions(entries) {
  return (entries || []).filter((entry) => !blocked.has(nameOf(entry)));
}

module.exports = function withAndroidManifestPermissions(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;

    manifest['uses-permission'] = filterPermissions(manifest['uses-permission']);
    manifest['uses-permission-sdk-23'] = filterPermissions(manifest['uses-permission-sdk-23']);
    manifest['uses-permission-sdk-m'] = filterPermissions(manifest['uses-permission-sdk-m']);

    const present = new Set((manifest['uses-permission'] || []).map(nameOf));
    for (const name of BLOCKED) {
      if (present.has(name)) continue;
      manifest['uses-permission'] = manifest['uses-permission'] || [];
      manifest['uses-permission'].push({
        $: {
          'android:name': name,
          'tools:node': 'remove',
        },
      });
    }

    return config;
  });
};
