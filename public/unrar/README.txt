Motor RAR WebAssembly para abrir archivos CBR.

Origen: @unrar-browser/core 1.0.3 (https://github.com/DavidKk/unrar-browser-wasm), MIT.
El UnRAR subyacente es freeware de Alexander Roshal; ver UNRAR-LICENSE.txt.

Parche local aplicado a unrar.js:
  - En updateMemoryViews() se expone Module.HEAPU8 con Object.defineProperty.
  Esto permite copiar rápidamente los archivos extraídos desde la memoria WASM
  (la API original solo ofrecía un acceso byte a byte muy lento).

No actualizar unrar.js sin volver a aplicar el parche.
