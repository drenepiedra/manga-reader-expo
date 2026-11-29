import React from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { RAR_ENGINE_HTML } from '../lib/rarEngineHtml.native';
import {
  handleRarMessage,
  markRarFailed,
  resetRarReady,
  setRarView,
} from '../lib/rarBridge.native';

// El HTML y el source se mantienen estables: si cambian en cada render, el
// WebView se recargaría y se perdería el motor RAR durante la extracción.
const RAR_SOURCE = { html: RAR_ENGINE_HTML };

function handleRarError(event) {
  markRarFailed(event?.nativeEvent?.description || 'No se pudo iniciar el motor RAR.');
}

// WebView invisible que ejecuta el motor UnRAR (WASM) para extraer CBR
// (RAR4 y RAR5) en Android/iOS. En web no se monta: se usa cbr.web.js.
function RarEngineBridge() {
  return (
    <View style={styles.host}>
      <WebView
        ref={setRarView}
        source={RAR_SOURCE}
        onMessage={handleRarMessage}
        onLoadStart={resetRarReady}
        onError={handleRarError}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
        style={styles.webview}
      />
    </View>
  );
}

export default React.memo(RarEngineBridge);

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    width: 1,
    height: 1,
    left: -10,
    top: -10,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  webview: {
    width: 1,
    height: 1,
    opacity: 0,
  },
});
