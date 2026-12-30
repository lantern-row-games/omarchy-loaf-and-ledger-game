// The words every one of these games shares, by language. A game's own words.js wins where both have one.
const SHARED_WORDS = {
  en: {
    language: 'English', auto: 'Automatic', begin: 'Press {Space} to begin', paused: 'PAUSED', resumeKey: 'Press {Esc} to resume', leave: 'Press {Q} to go back to Game Vibes', again: 'Press {Space} to play again', newBest: 'New best!', best: 'BEST',
    controls: 'CONTROLS', arrows: 'Arrows / WASD', mouse: 'Mouse', space: 'Space / Enter', kPause: 'Pause, resume, back to all games', kMute: 'Sound on or off', kOptions: 'Options, when paused or on the title', kInfo: 'Read out where things stand', close: 'Press any key to close',
    options: 'OPTIONS', optionsKey: 'Options {O}', optLanguage: 'Language', optMotion: 'Movement', motionAuto: 'As the system says', motionLess: 'Less', motionFull: 'Full', optGlow: 'Glow', optSound: 'Sound', on: 'On', off: 'Off', optLog: 'Log', showLog: 'Show', saveLog: 'Save as a file', logSays: 'What happened lately. It stays on this computer unless you share it.', back: 'Press {Esc} to go back',
    broken: 'Something went wrong. Your game is saved: the log in the options says more.', lostGraphics: 'The graphics stopped for a moment', no3d: 'NO 3D', no3dSays: 'This game needs WebGL, and the browser could not start it on this computer.',
  },
  pt: {
    language: 'Português', auto: 'Automático', begin: 'Pressione {Space} para começar', paused: 'PAUSA', resumeKey: 'Pressione {Esc} para continuar', leave: 'Pressione {Q} para voltar ao Game Vibes', again: 'Pressione {Space} para jogar de novo', newBest: 'Novo recorde!', best: 'RECORDE',
    controls: 'CONTROLES', arrows: 'Setas / WASD', mouse: 'Mouse', space: 'Espaço / Enter', kPause: 'Pausar, continuar, voltar à lista de jogos', kMute: 'Ligar ou desligar o som', kOptions: 'Opções, na pausa ou no início', kInfo: 'Ler em voz alta a situação do jogo', close: 'Pressione qualquer tecla para fechar',
    options: 'OPÇÕES', optionsKey: 'Opções {O}', optLanguage: 'Idioma', optMotion: 'Movimento', motionAuto: 'Como no sistema', motionLess: 'Menos', motionFull: 'Completo', optGlow: 'Brilho', optSound: 'Som', on: 'Ligado', off: 'Desligado', optLog: 'Registro', showLog: 'Mostrar', saveLog: 'Salvar em arquivo', logSays: 'O que aconteceu há pouco. Fica neste computador, a menos que você compartilhe.', back: 'Pressione {Esc} para voltar',
    broken: 'Algo deu errado. Seu jogo está salvo: o registro nas opções diz mais.', lostGraphics: 'Os gráficos pararam por um momento', no3d: 'SEM 3D', no3dSays: 'Este jogo precisa de WebGL, e o navegador não conseguiu iniciá-lo neste computador.',
  },
  es: {
    language: 'Español', auto: 'Automático', begin: 'Pulsa {Space} para empezar', paused: 'PAUSA', resumeKey: 'Pulsa {Esc} para seguir', leave: 'Pulsa {Q} para volver a Game Vibes', again: 'Pulsa {Space} para jugar otra vez', newBest: '¡Nuevo récord!', best: 'RÉCORD',
    controls: 'CONTROLES', arrows: 'Flechas / WASD', mouse: 'Ratón', space: 'Espacio / Intro', kPause: 'Pausar, seguir, volver a la lista de juegos', kMute: 'Activar o quitar el sonido', kOptions: 'Opciones, en la pausa o al inicio', kInfo: 'Leer en voz alta cómo va el juego', close: 'Pulsa cualquier tecla para cerrar',
    options: 'OPCIONES', optionsKey: 'Opciones {O}', optLanguage: 'Idioma', optMotion: 'Movimiento', motionAuto: 'Como el sistema', motionLess: 'Menos', motionFull: 'Completo', optGlow: 'Resplandor', optSound: 'Sonido', on: 'Sí', off: 'No', optLog: 'Registro', showLog: 'Mostrar', saveLog: 'Guardar en un archivo', logSays: 'Lo que ha pasado hace poco. Se queda en este ordenador salvo que lo compartas.', back: 'Pulsa {Esc} para volver',
    broken: 'Algo ha fallado. Tu partida está guardada: el registro, en las opciones, dice más.', lostGraphics: 'Los gráficos se han parado un momento', no3d: 'SIN 3D', no3dSays: 'Este juego necesita WebGL y el navegador no ha podido iniciarlo en este ordenador.',
  },
  fr: {
    language: 'Français', auto: 'Automatique', begin: 'Appuyez sur {Space} pour commencer', paused: 'PAUSE', resumeKey: 'Appuyez sur {Esc} pour reprendre', leave: 'Appuyez sur {Q} pour revenir à Game Vibes', again: 'Appuyez sur {Space} pour rejouer', newBest: 'Nouveau record !', best: 'RECORD',
    controls: 'COMMANDES', arrows: 'Flèches / WASD', mouse: 'Souris', space: 'Espace / Entrée', kPause: 'Pause, reprise, retour à la liste des jeux', kMute: 'Activer ou couper le son', kOptions: 'Options, en pause ou à l’accueil', kInfo: 'Lire à voix haute où en est la partie', close: 'Appuyez sur une touche pour fermer',
    options: 'OPTIONS', optionsKey: 'Options {O}', optLanguage: 'Langue', optMotion: 'Mouvement', motionAuto: 'Comme le système', motionLess: 'Réduit', motionFull: 'Complet', optGlow: 'Halo', optSound: 'Son', on: 'Oui', off: 'Non', optLog: 'Journal', showLog: 'Afficher', saveLog: 'Enregistrer dans un fichier', logSays: 'Ce qui s’est passé récemment. Il reste sur cet ordinateur, sauf si vous le partagez.', back: 'Appuyez sur {Esc} pour revenir',
    broken: 'Un problème est survenu. Votre partie est sauvegardée : le journal, dans les options, en dit plus.', lostGraphics: 'L’affichage s’est arrêté un instant', no3d: 'PAS DE 3D', no3dSays: 'Ce jeu a besoin de WebGL, que le navigateur n’a pas pu démarrer sur cet ordinateur.',
  },
  de: {
    language: 'Deutsch', auto: 'Automatisch', begin: '{Space} drücken, um zu beginnen', paused: 'PAUSE', resumeKey: 'Weiter mit {Esc}', leave: 'Mit {Q} zurück zu Game Vibes', again: 'Mit {Space} noch einmal spielen', newBest: 'Neuer Rekord!', best: 'REKORD',
    controls: 'STEUERUNG', arrows: 'Pfeile / WASD', mouse: 'Maus', space: 'Leertaste / Enter', kPause: 'Pause, weiter, zurück zur Spieleliste', kMute: 'Ton an oder aus', kOptions: 'Optionen, in der Pause oder am Anfang', kInfo: 'Den Spielstand vorlesen', close: 'Zum Schließen eine Taste drücken',
    options: 'OPTIONEN', optionsKey: 'Optionen {O}', optLanguage: 'Sprache', optMotion: 'Bewegung', motionAuto: 'Wie im System', motionLess: 'Weniger', motionFull: 'Voll', optGlow: 'Leuchten', optSound: 'Ton', on: 'An', off: 'Aus', optLog: 'Protokoll', showLog: 'Zeigen', saveLog: 'Als Datei speichern', logSays: 'Was zuletzt geschah. Es bleibt auf diesem Computer, solange du es nicht teilst.', back: 'Zurück mit {Esc}',
    broken: 'Etwas ist schiefgegangen. Dein Spiel ist gespeichert: Mehr steht im Protokoll in den Optionen.', lostGraphics: 'Die Grafik hat kurz ausgesetzt', no3d: 'KEIN 3D', no3dSays: 'Dieses Spiel braucht WebGL, und der Browser konnte es auf diesem Computer nicht starten.',
  },
  zh: {
    language: '简体中文', auto: '自动', begin: '按 {Space} 开始', paused: '已暂停', resumeKey: '按 {Esc} 继续', leave: '按 {Q} 返回 Game Vibes', again: '按 {Space} 再玩一次', newBest: '新纪录！', best: '最佳',
    controls: '操作', arrows: '方向键 / WASD', mouse: '鼠标', space: '空格 / Enter', kPause: '暂停、继续、返回游戏列表', kMute: '开关声音', kOptions: '选项（暂停时或标题画面）', kInfo: '朗读当前局势', close: '按任意键关闭',
    options: '选项', optionsKey: '选项 {O}', optLanguage: '语言', optMotion: '动态效果', motionAuto: '跟随系统', motionLess: '减少', motionFull: '完整', optGlow: '光晕', optSound: '声音', on: '开', off: '关', optLog: '日志', showLog: '显示', saveLog: '保存为文件', logSays: '最近发生的事情。除非你主动分享，否则只留在这台电脑上。', back: '按 {Esc} 返回',
    broken: '出错了。你的游戏已保存，详情请看选项中的日志。', lostGraphics: '画面中断了一下', no3d: '无法显示 3D', no3dSays: '本游戏需要 WebGL，但浏览器无法在这台电脑上启动它。',
  },
};
for (const [lang, words] of Object.entries(SHARED_WORDS)) WORDS[lang] = { ...words, ...WORDS[lang] };
