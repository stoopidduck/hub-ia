# Hub IA

Claude, ChatGPT, Gemini y Copilot en una sola aplicación de escritorio para Windows, sin instalar las apps nativas de cada uno.

## Características

- **Barra lateral** con las cuatro IAs. Cambia entre ellas con un clic o con **Ctrl+1…4**.
- **Sesiones independientes y persistentes**: inicias sesión una vez en cada IA (con la cuenta que quieras) y se recuerda. Cada servicio tiene su propio almacenamiento aislado.
- **Login con Google / Microsoft / Apple** dentro de la app; el resto de enlaces se abren en tu navegador.
- **Clic derecho en un icono**: ir al inicio, recargar, cerrar sesión (borra los datos de esa IA) y "Acerca de".
- Atajos: **F5** / **Ctrl+R** recargar, **Alt+←** atrás, **F11** pantalla completa, **F12** herramientas de desarrollo.
- Micrófono permitido (modos de voz), corrector ortográfico y menú copiar/pegar.

## Uso

Requiere [Node.js](https://nodejs.org/) LTS.

```bash
npm install
npm start          # ejecutar en modo desarrollo
npm run dist       # generar ejecutables en dist/
```

`npm run dist` genera:

- `dist/HubIA-portable-<versión>.exe`: ejecutable portable, un solo archivo, sin instalación.
- `dist/Hub IA Setup <versión>.exe`: instalador con acceso directo en el escritorio y el menú Inicio.

> Si npm bloquea el script de instalación de Electron (npm ≥ 11), ejecuta `node node_modules/electron/install.js`.

## Añadir o cambiar servicios

Edita `src/services.js` (URL, icono en `src/renderer/icons/`, color de fondo) y vuelve a ejecutar.

## Aviso

Proyecto personal no afiliado a Anthropic, OpenAI, Google ni Microsoft. Los nombres y logotipos de cada servicio pertenecen a sus respectivos propietarios. La app solo carga las webs oficiales de cada servicio.

---

Copyright © 2026 stoopiDEV
