# Privacidad y Data Safety

## Inventario real de datos

| Dato | Dónde | Sale del dispositivo | Declaración |
| --- | --- | --- | --- |
| Archivos importados por el usuario | Almacenamiento privado de la app | No | No recogido |
| Metadatos de biblioteca (título, formato, tamaño, serie) | Almacenamiento local | No | No recogido |
| Progreso de lectura, colecciones y ajustes | Almacenamiento local | No | No recogido |
| Portadas y caché de páginas | Zona de caché local | No | No recogido |
| Dirección de correo para soporte | Solo si el usuario escribe | Sí, por el cliente de correo del usuario | No recogido por la app |
| Analítica / publicidad / tracking | No existe | — | No |
| Cuentas / backend | No existe | — | No |

## Apple App Privacy

- **Data Not Collected.**
- **Tracking:** No.
- **Third-party advertising:** No.
- **Third-party analytics:** No.
- **Privacy manifest:** `ios.privacyManifests` con:
  - `NSPrivacyAccessedAPICategoryUserDefaults` — `CA92.1` (preferencias propias de la app).
  - `NSPrivacyAccessedAPICategoryFileTimestamp` — `C617.1` (archivos dentro del contenedor).
  - `NSPrivacyAccessedAPICategorySystemBootTime` — `35F9.1` (medición de tiempo de la app).
  - `NSPrivacyCollectedDataTypes: []`.
  - `NSPrivacyTracking: false`.

Si App Store Connect pregunta por datos de "Files & Docs", la respuesta correcta es que la app
**no recoge** datos: el procesamiento es local y no hay transmisión. La política debe explicarlo.

## Google Play Data Safety

- **Does your app collect or share any of the required user data types?** No.
- **Is all user data encrypted in transit?** No aplica: no hay transmisión.
- **Do you provide a way for users to request data deletion?** No hay cuentas ni datos en
  servidores; el usuario puede borrar archivos e historial dentro de la app y desinstalar.
- **Data types:** ninguno.
- **Data deletion URL:** no requerida (no hay cuentas). Si Play la pide, usa la página de soporte
  explicando la eliminación local.

## SDKs y terceros

- Expo / React Native: framework local.
- `@react-native-async-storage/async-storage`: preferencias y estado locales.
- `expo-file-system`: almacenamiento local.
- `expo-document-picker`: selector del sistema; no accede a archivos que el usuario no elija.
- `expo-keep-awake`: mantiene la pantalla encendida durante la lectura.
- `expo-sharing` (si se añade): abre el PDF en otra app, acción iniciada por el usuario.
- JSZip, PDF.js, unrar-js y UnRAR: procesan archivos localmente; no hacen peticiones de red.

Ninguno envía datos a un servidor en esta configuración.

## Cambios que obligan a actualizar esta declaración

- Añadir analítica, crash reporting, publicidad, atribución o cualquier SDK de red.
- Añadir cuentas, sincronización, nube, compras o suscripciones.
- Añadir descarga de contenido desde Internet.
- Permitir compartir archivos entre usuarios.
- Añadir funciones de IA que envíen datos a terceros.
