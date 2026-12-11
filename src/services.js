// Cada servicio tiene su propia partición persistente => sesiones independientes.
// icon: archivo en src/renderer/icons · bg: fondo de la baldosa · pad: margen interior del icono (px)
module.exports = [
  { id: 'claude',  name: 'Claude',  url: 'https://claude.ai/',             icon: 'claude.png',  bg: '#D97757', pad: 0 },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/',           icon: 'chatgpt.png', bg: '#FFFFFF', pad: 7 },
  { id: 'gemini',  name: 'Gemini',  url: 'https://gemini.google.com/app',  icon: 'gemini.png',  bg: '#2A2A2A', pad: 8 },
  { id: 'copilot', name: 'Copilot', url: 'https://copilot.microsoft.com/', icon: 'copilot.png', bg: '#2A2A2A', pad: 7 },
];
