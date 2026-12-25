# HyperClix

**Español** | [简体中文](README.zh-CN.md)

Cliente Linux independiente y de código abierto para interconectividad entre dispositivos compatible con los protocolos **Xiaomi HyperConnect / Lyra**. Construido con un daemon y stack de protocolo en **Rust**, un cliente de escritorio en **Tauri 2 + React 19 + TypeScript + Tailwind CSS v4**, decodificación acelerada por hardware (**FFmpeg VA-API** y **NVIDIA NVDEC/CUDA**) y un renderizador **WebGL2 NV12/YUV420P**.

> [!NOTE]
> HyperClix es una implementación independiente de código abierto sin afiliación oficial con Xiaomi Inc. y se encuentra en desarrollo activo.
> Probado originalmente en ROM China / cuentas CN y en este fork también verificado en **ROM Global (POCO F8 Ultra)**.

## Novedades de este fork (`cpm2608/HyperClix`)

> [!NOTE]
> **Uso de IA:** En el desarrollo, documentación y mantenimiento de este fork se ha utilizado asistencia de **Inteligencia Artificial (IA)**, siempre revisada y probada por el mantenedor.

Cambios y mejoras añadidas sobre el proyecto original [`ZeroFormStudio/HyperClix`](https://github.com/ZeroFormStudio/HyperClix):

- **Traducción completa al español (`es-ES.json`):** paridad total de claves (`330/330`) con `en-US.json` y `zh-CN.json`.
- **Interfaz estilo macOS / HyperOS:** paleta y acentos azules (`#007aff` / `#0a84ff`), superficies más suaves en tema claro y oscuro, efecto vidrio esmerilado (`backdrop-filter`), esquinas redondeadas, barra de visor translúcida y controles de ventana sobrios acordes a GNOME/KDE.
- **Integración mejorada con GNOME y KDE:** archivo `.desktop` actualizado con nombres/descripciones en español, `Keywords` para GNOME Overview y KDE KRunner, `X-GNOME-UsesNotifications=true` y categorías de escritorio completas.
- **Empaquetado `.deb`, `.rpm` y `.flatpak`:** publicación automática en [GitHub Releases](https://github.com/cpm2608/HyperClix/releases) para **Ubuntu/Debian/derivados (`.deb`)** y **Fedora (`.rpm`)** en `x86_64` y `aarch64`, y **Flatpak (`.flatpak`)** en `x86_64` con **`adb` incluido** (**sin AppImage**).
- **Actualizador desde este fork con reinicio integrado:** *Buscar actualizaciones* consulta directamente `cpm2608/HyperClix/releases/latest`, descarga e instala el paquete `.deb`/`.rpm` compatible (`pkexec apt-get` / `pkexec dnf`) y pregunta si deseas **reiniciar HyperClix** para cerrar y volver a abrir la app con la nueva versión.
- **Aceleración por hardware NVIDIA NVDEC/CUDA:** fallback automático `VA-API → NVDEC/CUDA → Software (CPU)` para GPUs NVIDIA (ej. GeForce GTX 1660 SUPER).
- **Carpeta por defecto de recibidos `<Descargas>/Xiaomi`:** usa `$XDG_DOWNLOAD_DIR/Xiaomi` (`~/Descargas/Xiaomi` en español, `~/Downloads/Xiaomi` en inglés).
- **Reconexión inteligente tras desconexión y rotación de MAC BLE:** si la sesión se cae de forma inesperada (`peer offline` / pérdida breve de red) en un dispositivo con **Auto** activado, `hyperclixd` reintenta automáticamente en segundo plano (`3s / 8s / 15s / 30s / 60s`, primero por LAN y luego por BLE) sin requerir pulsar *Conectar*; no se activa al pulsar *Desconectar* manualmente. Además, si la MAC Bluetooth aleatoria guardada expira o no responde (`timed out`), escanea automáticamente un dispositivo de la misma cuenta y tipo cercano, reconecta con la nueva MAC y la actualiza en los dispositivos guardados sin tener que darlo de baja.
- **Compatibilidad probada:** **POCO F8 Ultra** (`4.0.2.0` / `4.0.4.0.XPMMIXM.D01`, Global, HyperOS 4, Android 17) sin modo desarrollador ni ADB, con reintento automático `BT_SECURITY_LOW → BT_SECURITY_MEDIUM` en BLE L2CAP ATT ante errores `EACCES`, y soporte multidispositivo para tablets como **Redmi Pad 2 Pro**.
- **Sonda experimental de notificaciones (`NotificationTrans`):** al conectar un dispositivo que anuncie `com.milink.service:NotificationTrans`, abre el canal y registra en `Registros` los paquetes recibidos para implementar el espejo completo de notificaciones en GNOME/KDE.
- **Módulo opcional *Herramientas ADB* (estilo XiaomiADBFastbootTools):** permite **ocultar/deshabilitar, mostrar, desinstalar (`--user 0`) y restaurar** apps desde Linux por **Wi-Fi** (autocompleta la IP del teléfono conectado + emparejamiento Android 11+) o **USB**. Avisa claramente al entrar que requiere Modo Desarrollador; las funciones principales de HyperClix **siguen sin necesitar ADB**. `adb` / `android-tools` se incluyen como dependencia en los paquetes `.deb` y `.rpm`.
- **Esquinas curvas de la ventana:** contenedor principal con `border-radius: 16px` y borde sutil sobre fondo transparente en GNOME y KDE.
- **Tema AMOLED puro (`#000000`):** disponible en *Configuración → Tema* y en el asistente inicial (`Sistema / Claro / Oscuro / AMOLED`).
- **Historial persistente del portapapeles:** guarda hasta 50 entradas entre reinicios en `localStorage`, con botón para **borrar todo el historial** o **eliminar entradas individuales**.
- **Controles rápidos de volumen, hacer sonar y Buscar por GPS:** nueva tarjeta en *Resumen* con **subir/bajar volumen**, **silenciar/restaurar**, **hacer sonar teléfono** (vía ADB cuando está conectado) y acceso directo a **Buscar por GPS** en Xiaomi Cloud Find Device (`https://i.mi.com/find`).

<p align="center">
  <img src="docs/screenshots/screen-and-apps.jpg" alt="Duplicación de pantalla de HyperClix junto a una ventana independiente de app en Linux" width="100%" />
  <br />
  <em>Duplicación de pantalla y ventana independiente redimensionable ejecutándose de forma nativa en Linux</em>
</p>

---

## Características principales

| Módulo | Descripción |
| :--- | :--- |
| **Descubrimiento LAN y autenticación** | Descubrimiento `mdns-sd`, inicio de sesión por QR con la misma cuenta Xiaomi y certificados multiperfil (`PC` / `OTHER_PC`), sobre transporte KCP cifrado |
| **BLE sin emparejamiento y BLE → LAN** | Conexión directa `AF_BLUETOOTH` L2CAP ATT sin privilegios (sin diálogo de emparejamiento del SO), con salto automático de BLE a LAN o Wi-Fi Direct |
| **Wi-Fi Direct concurrente** | Crea interfaces virtuales dedicadas `hcp2p0..7` mediante `hyperclix-p2pd` en modo GC **sin interrumpir el Wi-Fi ni internet del equipo**, con fallback automático a LAN |
| **Transferencia MiShare** | Envío y recepción bidireccional (MiExpress TCP + AES-128-GCM) tanto por LAN como por Wi-Fi Direct |
| **Duplicación de pantalla y ventanas de apps** | Decodificación por hardware H.264/HEVC (VA-API y NVIDIA NVDEC/CUDA, con cambio a software en Configuración) + renderizado WebGL2 YUV sin copia, teclado/ratón e IME CJK, arrastrar y soltar archivos, volumen independiente del visor (silenciado por defecto) y ventanas redimensionables que conservan el DPI nativo del teléfono |
| **Portapapeles entre dispositivos** | Sincronización bidireccional en segundo plano (texto, HTML, imágenes y archivos) dentro de `hyperclixd`, compatible automáticamente con Wayland (`ext-data-control-v1` / `zwlr-data-control-v1`) y X11 / Ubuntu GNOME XWayland (`XFixes`) |
| **Relevo de apps** | Sigue el estado activo de relevo del teléfono para continuar con un clic apps en ventana, enlaces del navegador y documentos |
| **Llamadas entre dispositivos** | Contestar, rechazar, poner en espera/reanudar, silenciar, devolver al teléfono o realizar llamadas desde Linux por LAN, con notificaciones interactivas (`org.freedesktop.Notifications`) y audio bidireccional full-duplex 16 kHz vía PipeWire (`DistAudio` WFD RTSP/RTP + AES-128-ECB) |
| **Cámara del teléfono y webcam virtual** | Vista previa inalámbrica de las cámaras frontal/trasera con salida opcional a cámara virtual nativa de PipeWire |
| **Daemon en segundo plano y bandeja** | `hyperclixd` (Session D-Bus + transferencia `OwnedFd` + bandeja `StatusNotifierItem`) + `hyperclix-p2pd` (sandbox sin root + Polkit + `rtnetlink` + `dhcproto`); al cerrar la UI principal se libera memoria de WebKit/GPU manteniendo la conexión activa |
| **Cliente de escritorio moderno** | Interfaz ligera Tauri 2 + React 19 + Tailwind v4 con asistente inicial, traducciones extensibles (`ui/src/locales/*.json`), temas claro/oscuro, memoria de tamaños de ventana por app, visor unificado de registros (`daemon` + `ui`) con nivel en vivo, actualizador con aviso de reinicio y ventanas de visor WebGL2 independientes |

---

## Capturas de pantalla

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/file-transfer.jpg" alt="Transferencia de archivos MiShare" />
      <br />
      <sub><strong>Transferencia de archivos MiShare</strong></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/clipboard.jpg" alt="Portapapeles entre dispositivos" />
      <br />
      <sub><strong>Portapapeles entre dispositivos</strong></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/phone-camera.jpg" alt="Cámara inalámbrica del teléfono" />
      <br />
      <sub><strong>Vista previa de cámara</strong></sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/interconnectivity-card.jpg" alt="Reconocimiento nativo en Xiaomi Interconnectivity" width="260" />
      <br />
      <sub><strong>Reconocimiento nativo</strong> (el teléfono ve Linux como una PC nativa)</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/clipboard-pasting.jpg" alt="Pegando imagen sincronizada desde Linux en el teléfono" width="260" />
      <br />
      <sub><strong>Portapapeles nativo</strong> (pegando directamente desde Linux en el teléfono)</sub>
    </td>
  </tr>
</table>

---

## Arquitectura (`xyz.zeroform.HyperClix`)

HyperClix utiliza un workspace de Rust en capas con estricta separación de privilegios para que toda la lógica principal se ejecute como un usuario normal sin privilegios:

- **`crates/hyperclix-proto`**: Esquemas `.proto` (`prost`) y framing de bajo nivel (Lyra / Auth / Mirror / Camera / Calling / Clipboard / MiShare) sin dependencias de red ni multimedia.
- **`crates/hyperclix-media`**: Helpers de sockets ligados a interfaz (`SO_BINDTODEVICE`) para LAN/P2P, puente WFD RTSP/RTP, audio de llamadas full-duplex con PipeWire (`call-audio`) y pipeline opcional `libav` (decodificación por hardware VA-API / NVDEC/CUDA primero, salida planar NV12/YUV420P) / ALSA / PipeWire (`decode`).
- **`crates/hyperclix-ipc`**: Contrato D-Bus `xyz.zeroform.HyperClix`, DTOs y `DaemonClient` ligero.
- **`crates/hyperclix-core`**: Identidad y certificados multi-cuenta, transportes (LAN KCP / BLE L2CAP ATT sin emparejamiento / Wi-Fi Direct), máquina de estados de sesión y todas las funciones de interconectividad (sin dependencias de FFmpeg ni ALSA).
- **`crates/hyperclixd`** (daemon `systemd --user`):
  - Posee el nombre de Session D-Bus `xyz.zeroform.HyperClix.Daemon` (`/xyz/zeroform/HyperClix/Daemon`), gestionando cuentas, sesiones, puente de portapapeles Wayland/X11, llamadas con notificaciones interactivas, bandeja del sistema (`ksni` `StatusNotifierItem`), MiShare, relevo, sonda experimental de notificaciones (`NotificationTrans`), registros unificados y sesiones multimedia.
  - Envía MPEG-TS / H.264 / HEVC comprimido por Unix `socketpair` + D-Bus SCM_RIGHTS `OwnedFd` al frontend, liberando los streams automáticamente si una ventana se cierra o falla; sigue ejecutándose en segundo plano al cerrar la ventana principal.
- **`crates/hyperclix-p2pd`** (sandbox de capacidades no-root en System D-Bus, activación bajo demanda, auto-cierre por inactividad):
  - Se ejecuta bajo el usuario dedicado `hyperclix-p2p` solo con `CAP_NET_ADMIN` + `CAP_NET_RAW`, endurecido con `ProtectSystem=strict`, `ProtectHome=yes` y `NoNewPrivileges=yes`.
  - Usa `rtnetlink`, `dhcproto` + `etherparse` y una instancia privada de `wpa_supplicant` limitada a `hcp2p0..7`, protegida por Polkit (`xyz.zeroform.hyperclix.p2p.join`), sin tocar la interfaz Wi-Fi principal, la ruta por defecto ni el DNS del sistema.
  - Incluye modo fallback `--stdio`: al ejecutar desde código fuente sin servicios del sistema instalados, usa automáticamente `pkexec hyperclix-p2pd --stdio`.
- **`crates/hyperclix-ui` + `ui/`**: Cliente ligero Tauri 2 + React 19 + TypeScript + Tailwind CSS v4 (ID de aplicación: `xyz.zeroform.HyperClix`) con servidor WebSocket binario autenticado en `127.0.0.1`, renderizador WebGL2 NV12/YUV420P y actualizador automático desde GitHub Releases.
- **`packaging/`**: Configuraciones de systemd, D-Bus, Polkit y NetworkManager, además de scripts de instalación/desinstalación.

---

## Requisitos

Compatible con escritorios Linux **Wayland y X11** (GNOME / Ubuntu, KDE Plasma, Fedora, Sway, Hyprland, XFCE, etc.). La sincronización del portapapeles prefiere Wayland `ext-data-control-v1` / `zwlr-data-control-v1` y hace fallback automático a X11/XWayland `XFixes`. Los selectores de archivos usan `xdg-desktop-portal`.

### Dependencias de compilación

- **Rust**: `1.100+` (ver [rust-toolchain.toml](rust-toolchain.toml))
- **Node.js y pnpm**: Node `24+`, `pnpm` (para compilar `ui/`)
- **Toolchain**: Compilador de C, `pkg-config`, `libclang`, `protoc` (compilador Protobuf)
- **Librerías de desarrollo del sistema**:
  - OpenSSL (`libssl` / `libcrypto`)
  - Librerías de desarrollo FFmpeg (`libavcodec`, `libavformat`, `libavutil`, `libswscale`, `libswresample`)
  - ALSA (`libasound`)
  - PipeWire (`libpipewire-0.3`)
  - Librerías Tauri 2 Linux: `webkit2gtk-4.1`, `gtk3`, `librsvg`

### Dependencias en tiempo de ejecución

- **Descubrimiento Bluetooth**: BlueZ (`bluetoothd`)
- **Wi-Fi Direct concurrente**: `iw`, `wpa_supplicant`, `wpa_cli` (`pkexec` al ejecutar sin instalar)
- **Decodificación de video por hardware (recomendado)**: Driver VA-API (Intel/AMD/Mesa) o driver propietario NVIDIA (NVDEC/CUDA); hace fallback automático a CPU
- **Webcam virtual y audio de llamadas (opcional)**: PipeWire (nodo de cámara virtual nativo `Video/Source` y audio full-duplex de llamadas)

---

## Instalación y compilación

### Opción 1: Paquetes `.deb` y `.rpm` (Recomendado)

Descarga la última versión desde [GitHub Releases](https://github.com/cpm2608/HyperClix/releases) (arquitecturas `x86_64` y `aarch64`):

- **Ubuntu / Debian / derivados:**
  ```sh
  sudo apt install ./hyperclix_*_amd64.deb
  ```
- **Fedora:**
  ```sh
  sudo dnf install ./hyperclix-*.x86_64.rpm
  ```
- **Flatpak (`x86_64`, incluye `adb`):**
  ```sh
  flatpak install --user ./hyperclix-*-linux-x86_64.flatpak
  flatpak run xyz.zeroform.HyperClix
  ```

*(Este fork no publica AppImage.)*

### Opción 2: Compilar desde el código fuente

#### 1. Compilar frontend y binarios release

```sh
pnpm --dir ui install
pnpm --dir ui build
cargo build --workspace --release
```

#### 2. Instalar servicios del sistema (Recomendado)

Evita avisos repetidos de elevación para Wi-Fi Direct:

```sh
sudo ./packaging/install.sh
systemctl --user daemon-reload
systemctl --user enable --now hyperclixd.service
```

Desinstalar:

```sh
sudo ./packaging/uninstall.sh
```

#### 3. Ejecutar directo desde código fuente (sin instalar)

```sh
./run.sh
```

---

## Comunidad y contacto

- **Fork actual (Issues / Releases):** [cpm2608/HyperClix](https://github.com/cpm2608/HyperClix)
- **Proyecto original (upstream):** [ZeroFormStudio/HyperClix](https://github.com/ZeroFormStudio/HyperClix)
- **Discusiones del proyecto original (Global):** [GitHub Discussions](https://github.com/ZeroFormStudio/HyperClix/discussions)
- **Correo del mantenedor original:** [contact@zeroform.xyz](mailto:contact@zeroform.xyz)

---

## Rutas de datos y registros

Sigue la especificación XDG Base Directory (resuelta mediante `directories`):

| Propósito | Ruta por defecto | Variable de entorno |
| :--- | :--- | :--- |
| Configuración (tema, nombre del equipo, automatización, tamaños de ventana) | `~/.config/hyperclix/config.json` | `$XDG_CONFIG_HOME/hyperclix/config.json` |
| Credenciales multi-cuenta y certificados | `~/.local/share/hyperclix/accounts/` | `$XDG_DATA_HOME/hyperclix/accounts/` |
| Archivos recibidos | `~/Descargas/Xiaomi/` (`$XDG_DOWNLOAD_DIR/Xiaomi`) | Configurable en la app |
| Caché del portapapeles | `~/.cache/hyperclix/clipboard/` | `$XDG_CACHE_HOME/hyperclix/` |
| Registros unificados (`app-*.log`, `ui-*.log`) | `~/.local/state/hyperclix/logs/` | `$XDG_STATE_HOME/hyperclix/logs/` |

El nivel de detalle de los registros puede cambiarse en vivo en la pestaña **Registros** (`ERROR` / `WARN` / `INFO` / `DEBUG` / `TRACE`), o al iniciar mediante variable de entorno:

```sh
HYPERCLIX_LOG=debug ./run.sh
```

---

## Aviso legal y descargo de responsabilidad

> [!IMPORTANT]
> **Antes de usar HyperClix, el cliente requiere leer y aceptar el Acuerdo de Licencia de Usuario Final (EULA). Compilar, distribuir o usar el código fuente o binarios de este proyecto indica que comprendes y aceptas los siguientes términos.**

1. **No afiliación y marcas comerciales**
   - HyperClix es un proyecto independiente de código abierto de terceros y **no está afiliado, asociado, autorizado, patrocinado ni respaldado por Xiaomi Inc. ni ninguna de sus filiales**.
   - Los nombres de productos y marcas comerciales mencionados en este repositorio —como "Xiaomi", "HyperOS", "MIUI", "MiShare" y "Lyra"— pertenecen a sus respectivos propietarios y se mencionan únicamente para describir interoperabilidad.
   - Este repositorio **no contiene** binarios propietarios del fabricante, librerías de código cerrado, recursos oficiales, claves privadas ni código protegido con derechos de autor; todo el código es una implementación original de código abierto para interoperabilidad multiplataforma.

2. **Uso personal y legítimo de interoperabilidad**
   - Este proyecto está destinado a la interoperabilidad entre Linux y dispositivos móviles que **poseas legalmente o estés explícitamente autorizado a usar**.
   - No debes usar este proyecto para acceso no autorizado a dispositivos de terceros, elusión de controles de seguridad, suplantación comercial, abuso automatizado ni ninguna actividad que viole las leyes aplicables o los términos de servicio del fabricante.

3. **Aviso de cuenta y privacidad**
   - HyperClix **no opera servidores de retransmisión en la nube de terceros**. El inicio de sesión por QR lo inicia el usuario directamente con los endpoints de autenticación del fabricante, y las credenciales/certificados resultantes se almacenan localmente con permisos restringidos. Las transferencias por LAN, Bluetooth y Wi-Fi Direct ocurren directamente entre dispositivos locales.
   - Iniciar sesión con un cliente de terceros puede activar controles de riesgo o entrar en conflicto con ciertos términos de servicio. Eres el único responsable de evaluar y asumir cualquier riesgo resultante.

4. **Sin garantía / Limitación de responsabilidad**
   - Este software se proporciona **"TAL CUAL" (`AS-IS`)** sin garantía de ningún tipo, expresa o implícita. Las actualizaciones del sistema operativo o cambios de protocolo pueden interrumpir algunas o todas las funciones en cualquier momento.
   - En la máxima medida permitida por la ley aplicable, los autores y colaboradores no serán responsables de ningún daño directo, indirecto, incidental, especial o consecuente derivado del uso o la imposibilidad de uso de este software.

5. **Retirada / Contacto para titulares de derechos**
   - Si algún titular de marca o derechos de autor considera que algún contenido de este repositorio infringe sus derechos, por favor contáctanos mediante GitHub Issues o [contact@zeroform.xyz](mailto:contact@zeroform.xyz) para revisarlo y atenderlo de inmediato.

---

## Licencia

Licenciado bajo la [Licencia MIT](LICENSE).
