// Textos da interface, rotas e rótulos. D17 (09/12/2026): português e inglês como
// prioridade, espanhol e mandarim junto; todas as versões além do português foram
// traduzidas automaticamente e ainda não foram revisadas (aviso em toda página).

export const IDIOMAS = ['pt', 'en', 'es', 'zh'];
const PREFIXO = { pt: '', en: '/en', es: '/es', zh: '/zh' };

// Segmentos de URL por idioma. A espécie usa o id do catálogo em todos os idiomas.
const SEG = {
  pt: { especies: 'especies', professores: 'professores', seguir: 'como-seguir', sobre: 'sobre', privacidade: 'privacidade' },
  en: { especies: 'species', professores: 'teachers', seguir: 'follow', sobre: 'about', privacidade: 'privacy' },
  es: { especies: 'especies', professores: 'profesores', seguir: 'seguir', sobre: 'sobre', privacidade: 'privacidad' },
  zh: { especies: 'species', professores: 'teachers', seguir: 'follow', sobre: 'about', privacidade: 'privacy' },
};
export const SEGMENTOS = SEG;

export function rota(lang, chave, id) {
  const p = PREFIXO[lang];
  if (chave === 'inicio') return `${p}/`;
  if (chave === 'rss') return `${p}/rss.xml`;
  if (chave === 'especies' && id) return `${p}/${SEG[lang].especies}/${id}/`;
  return `${p}/${SEG[lang][chave]}/`;
}

export function rotaProfessoresEspecie(lang, id) {
  return `${rota(lang, 'especies', id)}${SEG[lang].professores}/`;
}

// Página equivalente em outro idioma (seletor de idioma e hreflang).
export function trocarIdioma(caminho, para) {
  let de = 'pt';
  let resto = caminho;
  for (const l of IDIOMAS) {
    if (l !== 'pt' && (caminho === PREFIXO[l] || caminho.startsWith(PREFIXO[l] + '/'))) { de = l; resto = caminho.slice(PREFIXO[l].length) || '/'; }
  }
  const partes = resto.split('/').filter(Boolean);
  if (!partes.length) return rota(para, 'inicio');
  const chave = Object.keys(SEG[de]).find((k) => SEG[de][k] === partes[0]);
  if (!chave) return rota(para, 'inicio');
  if (chave === 'especies' && partes[1]) {
    return partes[2] === SEG[de].professores ? rotaProfessoresEspecie(para, partes[1]) : rota(para, 'especies', partes[1]);
  }
  return rota(para, chave);
}

export const NOME_IDIOMA = { pt: 'Português', en: 'English', es: 'Español', zh: '中文' };
export const HREFLANG = { pt: 'pt-BR', en: 'en', es: 'es', zh: 'zh-Hans' };

export const T = {
  pt: {
    lang: 'pt-BR', ogLocale: 'pt_BR', locale: 'pt-BR',
    site: 'Biodiversidade do Brasil',
    frase: 'O Brasil extraordinário que você ainda não viu',
    lema: 'explore, admire e cuide!',
    sub: 'Uma espécie brasileira por dia: bichos, plantas e curiosidades.',
    menu: 'Menu', idioma: 'Idioma', pular: 'Pular para o conteúdo',
    nav: { especies: 'Espécies', professores: 'Professores', seguir: 'Como seguir', sobre: 'Sobre' },
    construindo: 'Em construção',
    construindoTexto: 'Estamos construindo o site e a plataforma da Biodiversidade do Brasil. Enquanto isso, acompanhe pelas redes acima.',
    saiuAgora: 'Saiu agora nas redes', ultimas: 'Últimas nas redes', porBioma: 'Explore por bioma', verTodas: 'Ver todas as espécies',
    conhecaMais: 'Conheça mais', paraProfessores: 'Para professores', paraProfessoresTexto: 'Material de aula pronto, para imprimir, com fontes.', abrir: 'Abrir',
    especiesTitulo: 'Espécies', publicadas: (n) => (n === 1 ? '1 publicada' : `${n} publicadas`),
    filtroBioma: 'Bioma', filtroGrupo: 'Grupo', todos: 'Todos', soAmeacadas: 'só ameaçadas',
    nenhumaNoFiltro: 'Nenhuma espécie com esse filtro.',
    porQuePoucas: 'Cada espécie aparece aqui depois de sair nas redes.', sigaPrimeiro: 'Siga para ver primeiro',
    nenhumaAinda: 'Nenhuma espécie saiu nas redes ainda.',
    fotoDe: 'Foto', via: 'via iNaturalist', dominioPublico: 'domínio público',
    grupo: 'Grupo', ondeVive: 'Onde vive', soNoBrasil: 'Só no Brasil?', sim: 'Sim (endêmica: só existe aqui)', nao: 'Não',
    biomasN: (n) => (n === 1 ? '1 bioma' : `${n} biomas`),
    mandeNoZap: 'Mande no zap', telegram: 'Telegram', copiar: 'Copiar link', copiado: 'Link copiado!', compartilhar: 'Compartilhar',
    ondeSaiu: 'Onde saiu', verPost: 'ver o post',
    conhecaMaisSobre: (e) => `Conheça mais sobre ${e.artigo || 'a'} ${e.nome}`, fechar: 'fechar',
    fonte: 'Fonte', fontes: 'Fontes', outrosNomes: 'Outros nomes', conservacao: 'Conservação', conservacaoFonte: 'Avaliação nacional',
    comoRevisamos: 'Como revisamos os fatos',
    emSalaDeAula: (e) => `${cap(e.nome)} em sala de aula`, imprimir: 'Imprimir',
    paraContar: 'Para contar à turma', perguntasTurma: 'Perguntas para a turma', atividade: 'Atividade', mesmasFontes: 'As mesmas da página da espécie',
    professoresTitulo: 'Para professores',
    professoresIntro: 'Material de aula sobre as espécies que já saíram nas redes. Cada material passa pela revisão de uma pessoa antes de aparecer aqui.',
    professoresVazio: 'Ainda não há material para professores publicado.',
    demo: 'DEMONSTRAÇÃO · dados de teste, fatos ainda não revisados · não divulgar', exemplo: 'Exemplo de layout',
    rodapeCookies: 'Este site não usa cookies.', rodapeFotos: 'Fotos com licença livre (CC), com crédito em cada página.',
    rss: 'RSS', privacidade: 'Privacidade',
    naoTraduzido: '', traducaoAuto: '',
    p404Titulo: 'Essa página ainda não existe 🐾',
    p404Texto: 'Se era uma espécie, talvez ela ainda não tenha saído nas redes. As espécies aparecem aqui depois do post.',
    p404Seguir: 'Siga nas redes para ver primeiro', p404Inicio: 'Voltar ao início',
  },
  en: {
    lang: 'en', ogLocale: 'en_US', locale: 'en-GB',
    site: 'Biodiversidade do Brasil',
    frase: 'The extraordinary Brazil you have not seen yet',
    lema: 'explore, admire and care!',
    sub: 'One Brazilian species a day: animals, plants and curious facts.',
    menu: 'Menu', idioma: 'Language', pular: 'Skip to content',
    nav: { especies: 'Species', professores: 'Teachers', seguir: 'Follow', sobre: 'About' },
    construindo: 'Under construction',
    construindoTexto: 'We are building the Biodiversidade do Brasil website and platform. Meanwhile, follow us on the networks above.',
    saiuAgora: 'Just posted', ultimas: 'Latest posts', porBioma: 'Explore by biome', verTodas: 'See all species',
    conhecaMais: 'Learn more', paraProfessores: 'For teachers', paraProfessoresTexto: 'Ready-to-print classroom material, with sources.', abrir: 'Open',
    especiesTitulo: 'Species', publicadas: (n) => (n === 1 ? '1 published' : `${n} published`),
    filtroBioma: 'Biome', filtroGrupo: 'Group', todos: 'All', soAmeacadas: 'threatened only',
    nenhumaNoFiltro: 'No species match this filter.',
    porQuePoucas: 'Each species shows up here after it is posted on our social networks.', sigaPrimeiro: 'Follow us to see it first',
    nenhumaAinda: 'No species has been posted yet.',
    fotoDe: 'Photo', via: 'via iNaturalist', dominioPublico: 'public domain',
    grupo: 'Group', ondeVive: 'Where it lives', soNoBrasil: 'Only in Brazil?', sim: 'Yes (endemic: found only here)', nao: 'No',
    biomasN: (n) => (n === 1 ? '1 biome' : `${n} biomes`),
    mandeNoZap: 'Share on WhatsApp', telegram: 'Telegram', copiar: 'Copy link', copiado: 'Link copied!', compartilhar: 'Share',
    ondeSaiu: 'Where it was posted', verPost: 'see the post',
    conhecaMaisSobre: (e) => `Learn more about the ${e.nome}`, fechar: 'close',
    fonte: 'Source', fontes: 'Sources', outrosNomes: 'Other names', conservacao: 'Conservation', conservacaoFonte: 'National assessment',
    comoRevisamos: 'How we review the facts',
    emSalaDeAula: (e) => `The ${e.nome} in the classroom`, imprimir: 'Print',
    paraContar: 'To tell the class', perguntasTurma: 'Questions for the class', atividade: 'Activity', mesmasFontes: 'The same as the species page',
    professoresTitulo: 'For teachers',
    professoresIntro: 'Classroom material about the species already posted on our networks. Every piece is reviewed by a person before it shows up here.',
    professoresVazio: 'No teacher material has been published yet.',
    demo: 'DEMO · test data, facts not reviewed yet · do not share', exemplo: 'Layout example',
    rodapeCookies: 'This website does not use cookies.', rodapeFotos: 'Freely licensed (CC) photos, credited on every page.',
    rss: 'RSS', privacidade: 'Privacy',
    naoTraduzido: 'This text is shown in the original Portuguese.',
    traducaoAuto: 'This English version was translated automatically and is not an official version.', ajudeTraduzir: 'Help us review it',
    p404Titulo: 'This page does not exist yet 🐾',
    p404Texto: 'If it was a species, it may not have been posted on our networks yet.',
    p404Seguir: 'Follow us to see it first', p404Inicio: 'Back to the home page',
  },
  es: {
    lang: 'es', ogLocale: 'es_ES', locale: 'es-ES',
    site: 'Biodiversidade do Brasil',
    frase: 'El Brasil extraordinario que todavía no has visto',
    lema: '¡explora, admira y cuida!',
    sub: 'Una especie brasileña por día: animales, plantas y curiosidades.',
    menu: 'Menú', idioma: 'Idioma', pular: 'Saltar al contenido',
    nav: { especies: 'Especies', professores: 'Docentes', seguir: 'Cómo seguir', sobre: 'Sobre' },
    construindo: 'En construcción',
    construindoTexto: 'Estamos construyendo el sitio y la plataforma de Biodiversidade do Brasil. Mientras tanto, síguenos en las redes de arriba.',
    saiuAgora: 'Recién publicado', ultimas: 'Lo último en las redes', porBioma: 'Explora por bioma', verTodas: 'Ver todas las especies',
    conhecaMais: 'Conoce más', paraProfessores: 'Para docentes', paraProfessoresTexto: 'Material de clase listo para imprimir, con fuentes.', abrir: 'Abrir',
    especiesTitulo: 'Especies', publicadas: (n) => (n === 1 ? '1 publicada' : `${n} publicadas`),
    filtroBioma: 'Bioma', filtroGrupo: 'Grupo', todos: 'Todos', soAmeacadas: 'solo amenazadas',
    nenhumaNoFiltro: 'Ninguna especie con este filtro.',
    porQuePoucas: 'Cada especie aparece aquí después de publicarse en nuestras redes.', sigaPrimeiro: 'Síguenos para verla primero',
    nenhumaAinda: 'Todavía no se ha publicado ninguna especie.',
    fotoDe: 'Foto', via: 'vía iNaturalist', dominioPublico: 'dominio público',
    grupo: 'Grupo', ondeVive: 'Dónde vive', soNoBrasil: '¿Solo en Brasil?', sim: 'Sí (endémica: solo existe aquí)', nao: 'No',
    biomasN: (n) => (n === 1 ? '1 bioma' : `${n} biomas`),
    mandeNoZap: 'Enviar por WhatsApp', telegram: 'Telegram', copiar: 'Copiar enlace', copiado: '¡Enlace copiado!', compartilhar: 'Compartir',
    ondeSaiu: 'Dónde se publicó', verPost: 'ver la publicación',
    conhecaMaisSobre: (e) => `Conoce más sobre ${e.nome}`, fechar: 'cerrar',
    fonte: 'Fuente', fontes: 'Fuentes', outrosNomes: 'Otros nombres', conservacao: 'Conservación', conservacaoFonte: 'Evaluación nacional',
    comoRevisamos: 'Cómo revisamos los datos',
    emSalaDeAula: (e) => `${cap(e.nome)} en el aula`, imprimir: 'Imprimir',
    paraContar: 'Para contar a la clase', perguntasTurma: 'Preguntas para la clase', atividade: 'Actividad', mesmasFontes: 'Las mismas de la página de la especie',
    professoresTitulo: 'Para docentes',
    professoresIntro: 'Material de clase sobre las especies ya publicadas en nuestras redes. Cada material es revisado por una persona antes de aparecer aquí.',
    professoresVazio: 'Todavía no hay material para docentes publicado.',
    demo: 'DEMOSTRACIÓN · datos de prueba, sin revisar · no difundir', exemplo: 'Ejemplo de diseño',
    rodapeCookies: 'Este sitio no usa cookies.', rodapeFotos: 'Fotos con licencia libre (CC), con crédito en cada página.',
    rss: 'RSS', privacidade: 'Privacidad',
    naoTraduzido: 'Este texto se muestra en el portugués original.',
    traducaoAuto: 'Esta versión en español fue traducida automáticamente y no es una versión oficial.', ajudeTraduzir: 'Ayúdanos a revisarla',
    p404Titulo: 'Esta página todavía no existe 🐾',
    p404Texto: 'Si era una especie, quizá todavía no se ha publicado en nuestras redes.',
    p404Seguir: 'Síguenos para verla primero', p404Inicio: 'Volver al inicio',
  },
  zh: {
    lang: 'zh-Hans', ogLocale: 'zh_CN', locale: 'zh-CN',
    site: 'Biodiversidade do Brasil',
    frase: '你还没见过的非凡巴西',
    lema: '探索、欣赏、守护！',
    sub: '每天一个巴西物种：动物、植物和趣闻。',
    menu: '菜单', idioma: '语言', pular: '跳到正文',
    nav: { especies: '物种', professores: '教师', seguir: '关注我们', sobre: '关于' },
    construindo: '建设中',
    construindoTexto: '我们正在建设 Biodiversidade do Brasil 的网站和平台。在此期间，请通过上方的社交网络关注我们。',
    saiuAgora: '最新发布', ultimas: '社交网络上的最新内容', porBioma: '按生物群系浏览', verTodas: '查看所有物种',
    conhecaMais: '了解更多', paraProfessores: '教师专区', paraProfessoresTexto: '可直接打印的课堂材料，附有来源。', abrir: '打开',
    especiesTitulo: '物种', publicadas: (n) => `已发布 ${n} 种`,
    filtroBioma: '生物群系', filtroGrupo: '类群', todos: '全部', soAmeacadas: '仅受威胁物种',
    nenhumaNoFiltro: '没有符合此筛选条件的物种。',
    porQuePoucas: '每个物种在社交网络上发布之后才会出现在这里。', sigaPrimeiro: '关注我们，抢先看到',
    nenhumaAinda: '还没有发布任何物种。',
    fotoDe: '照片', via: '来自 iNaturalist', dominioPublico: '公有领域',
    grupo: '类群', ondeVive: '分布', soNoBrasil: '巴西特有？', sim: '是（特有种：只在这里生存）', nao: '否',
    biomasN: (n) => `${n} 个生物群系`,
    mandeNoZap: '通过 WhatsApp 分享', telegram: 'Telegram', copiar: '复制链接', copiado: '链接已复制！', compartilhar: '分享',
    ondeSaiu: '发布平台', verPost: '查看帖子',
    conhecaMaisSobre: (e) => `进一步了解${e.nome}`, fechar: '收起',
    fonte: '来源', fontes: '来源', outrosNomes: '其他名称', conservacao: '保护状况', conservacaoFonte: '国家评估',
    comoRevisamos: '我们如何审核内容',
    emSalaDeAula: (e) => `课堂上的${e.nome}`, imprimir: '打印',
    paraContar: '讲给学生听', perguntasTurma: '课堂提问', atividade: '活动', mesmasFontes: '与物种页面相同',
    professoresTitulo: '教师专区',
    professoresIntro: '关于已在社交网络发布的物种的课堂材料。每份材料都经过人工审核后才会出现在这里。',
    professoresVazio: '还没有发布教师材料。',
    demo: '演示 · 测试数据，内容未经审核 · 请勿传播', exemplo: '版式示例',
    rodapeCookies: '本网站不使用 cookie。', rodapeFotos: '照片采用自由许可（CC），每页均注明作者。',
    rss: 'RSS', privacidade: '隐私',
    naoTraduzido: '此文本显示的是葡萄牙语原文。',
    traducaoAuto: '此中文版本为机器翻译，并非官方版本。', ajudeTraduzir: '帮助我们审校',
    p404Titulo: '此页面尚不存在 🐾',
    p404Texto: '如果这是一个物种，它可能还没有在我们的社交网络上发布。',
    p404Seguir: '关注我们，抢先看到', p404Inicio: '返回首页',
  },
};

export function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export const GRUPOS = {
  mamifero: { pt: ['Mamífero', 'Mamíferos'], en: ['Mammal', 'Mammals'], es: ['Mamífero', 'Mamíferos'], zh: ['哺乳动物', '哺乳动物'] },
  ave: { pt: ['Ave', 'Aves'], en: ['Bird', 'Birds'], es: ['Ave', 'Aves'], zh: ['鸟类', '鸟类'] },
  reptil: { pt: ['Réptil', 'Répteis'], en: ['Reptile', 'Reptiles'], es: ['Reptil', 'Reptiles'], zh: ['爬行动物', '爬行动物'] },
  anfibio: { pt: ['Anfíbio', 'Anfíbios'], en: ['Amphibian', 'Amphibians'], es: ['Anfibio', 'Anfibios'], zh: ['两栖动物', '两栖动物'] },
  peixe: { pt: ['Peixe', 'Peixes'], en: ['Fish', 'Fish'], es: ['Pez', 'Peces'], zh: ['鱼类', '鱼类'] },
  inseto: { pt: ['Inseto', 'Insetos'], en: ['Insect', 'Insects'], es: ['Insecto', 'Insectos'], zh: ['昆虫', '昆虫'] },
  invertebrado: { pt: ['Invertebrado', 'Invertebrados'], en: ['Invertebrate', 'Invertebrates'], es: ['Invertebrado', 'Invertebrados'], zh: ['无脊椎动物', '无脊椎动物'] },
  arvore: { pt: ['Árvore', 'Árvores'], en: ['Tree', 'Trees'], es: ['Árbol', 'Árboles'], zh: ['树木', '树木'] },
  planta: { pt: ['Planta', 'Plantas'], en: ['Plant', 'Plants'], es: ['Planta', 'Plantas'], zh: ['植物', '植物'] },
  fungo: { pt: ['Fungo', 'Fungos'], en: ['Fungus', 'Fungi'], es: ['Hongo', 'Hongos'], zh: ['真菌', '真菌'] },
};
export function grupo(lang, g, plural = false) { return GRUPOS[g]?.[lang]?.[plural ? 1 : 0] || g; }

export const BIOMAS = ['Amazônia', 'Caatinga', 'Cerrado', 'Mata Atlântica', 'Pampa', 'Pantanal', 'Marinho'];
const BIOMAS_T = {
  en: { 'Amazônia': 'Amazon', 'Mata Atlântica': 'Atlantic Forest', 'Marinho': 'Marine' },
  es: { 'Amazônia': 'Amazonía', 'Mata Atlântica': 'Mata Atlántica', 'Marinho': 'Marino' },
  zh: { 'Amazônia': '亚马孙', 'Caatinga': '卡廷加', 'Cerrado': '塞拉多', 'Mata Atlântica': '大西洋森林', 'Pampa': '潘帕斯', 'Pantanal': '潘塔纳尔', 'Marinho': '海洋' },
};
export function bioma(lang, b) { return BIOMAS_T[lang]?.[b] || b; }
export function slug(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

// Status de conservação no Brasil (ICMBio), com explicação simples.
export const STATUS = {
  LC: { cor: 'folha', pt: ['Pouco preocupante', 'Não está ameaçada de extinção no Brasil.'], en: ['Least concern', 'Not threatened with extinction in Brazil.'], es: ['Preocupación menor', 'No está amenazada de extinción en Brasil.'], zh: ['无危', '在巴西没有灭绝威胁。'] },
  NT: { cor: 'ipe', pt: ['Quase ameaçada', 'Ainda não está ameaçada, mas pode ficar se nada mudar.'], en: ['Near threatened', 'Not threatened yet, but it may become so if nothing changes.'], es: ['Casi amenazada', 'Todavía no está amenazada, pero puede estarlo si nada cambia.'], zh: ['近危', '目前尚未受威胁，但如果情况不变可能会受到威胁。'] },
  VU: { cor: 'guara', ameacada: true, pt: ['Vulnerável', 'Ameaçada de extinção: corre risco alto na natureza.'], en: ['Vulnerable', 'Threatened: faces a high risk in the wild.'], es: ['Vulnerable', 'Amenazada: corre un riesgo alto en la naturaleza.'], zh: ['易危', '受威胁：在野外面临较高的灭绝风险。'] },
  EN: { cor: 'guara', ameacada: true, pt: ['Em perigo', 'Ameaçada de extinção: corre risco muito alto na natureza.'], en: ['Endangered', 'Threatened: faces a very high risk in the wild.'], es: ['En peligro', 'Amenazada: corre un riesgo muy alto en la naturaleza.'], zh: ['濒危', '受威胁：在野外面临很高的灭绝风险。'] },
  CR: { cor: 'boto', ameacada: true, pt: ['Criticamente em perigo', 'Ameaçada de extinção: corre risco extremamente alto na natureza.'], en: ['Critically endangered', 'Threatened: faces an extremely high risk in the wild.'], es: ['En peligro crítico', 'Amenazada: corre un riesgo extremadamente alto en la naturaleza.'], zh: ['极危', '受威胁：在野外面临极高的灭绝风险。'] },
  EW: { cor: 'boto', ameacada: true, pt: ['Extinta na natureza', 'Só sobrevive em cativeiro ou em cultivo.'], en: ['Extinct in the wild', 'Survives only in captivity or cultivation.'], es: ['Extinta en estado silvestre', 'Solo sobrevive en cautiverio o en cultivo.'], zh: ['野外灭绝', '仅在圈养或栽培条件下存活。'] },
  EX: { cor: 'boto', pt: ['Extinta', 'Não existe mais.'], en: ['Extinct', 'No longer exists.'], es: ['Extinta', 'Ya no existe.'], zh: ['灭绝', '已不复存在。'] },
  DD: { cor: 'branco', pt: ['Dados insuficientes', 'Ainda não há informação suficiente para avaliar o risco.'], en: ['Data deficient', 'There is not enough information to assess the risk yet.'], es: ['Datos insuficientes', 'Todavía no hay información suficiente para evaluar el riesgo.'], zh: ['数据缺乏', '目前还没有足够的信息来评估风险。'] },
  NE: { cor: 'branco', pt: ['Não avaliada', 'Ainda não passou pela avaliação nacional de risco de extinção.'], en: ['Not evaluated', 'Has not gone through the national extinction risk assessment yet.'], es: ['No evaluada', 'Todavía no pasó por la evaluación nacional de riesgo de extinción.'], zh: ['未评估', '尚未经过国家灭绝风险评估。'] },
};
export function status(lang, sigla) {
  const s = STATUS[sigla] || STATUS.NE;
  return { nome: s[lang][0], explica: s[lang][1], cor: s.cor, ameacada: !!s.ameacada, sigla: sigla || 'NE' };
}

export const REDES = {
  bluesky: { nome: 'Bluesky', icone: '🦋', perfil: 'https://bsky.app/profile/biodiverbrasil.bsky.social', cor: 'arara', me: true, detalhe: '@biodiverbrasil.bsky.social' },
  telegram: { nome: 'Telegram', icone: '✈️', perfil: 'https://t.me/biodiverbrasil', cor: 'folha', detalhe: { pt: 'Canal com a espécie do dia', en: 'Channel with the species of the day', es: 'Canal con la especie del día', zh: '每日物种频道' } },
  mastodon: { nome: 'Mastodon · Orgânica.Social', icone: '🐘', perfil: 'https://organica.social/@biodiversidadebrasil', cor: 'boto', me: true, detalhe: '@biodiversidadebrasil@organica.social', email: true },
  pinterest: { nome: 'Pinterest', icone: '📌', perfil: 'https://www.pinterest.com/biodiverbrasil/', cor: 'guara', detalhe: { pt: 'Pastas por bioma e grupo', en: 'Boards by biome and group', es: 'Tableros por bioma y grupo', zh: '按生物群系和类群分类的图板' } },
  youtube: { nome: 'YouTube', icone: '▶', perfil: 'https://www.youtube.com/@biodiverbrasil', cor: 'ipe', detalhe: '@biodiverbrasil' },
  threads: { nome: 'Threads', icone: '@' }, instagram: { nome: 'Instagram', icone: '📷' }, facebook: { nome: 'Facebook', icone: 'f' },
  tiktok: { nome: 'TikTok', icone: '♪' }, x: { nome: 'X', icone: 'X' }, linkedin: { nome: 'LinkedIn', icone: 'in' }, whatsapp: { nome: 'WhatsApp', icone: '💬' },
};

// Redes do link da bio (mesma ordem da v0). Fora: Meta travada, TikTok sem segurança, Kwai/X/LinkedIn sem conteúdo.
export const REDES_BIO = ['bluesky', 'telegram', 'mastodon', 'pinterest', 'youtube'];

// "via iNaturalist" ou "via Wikimedia Commons", pelo link da foto (18/12/2026)
export const viaFoto = (t, foto) => (/\/\/commons\.wikimedia\.org\//.test(foto?.link || '') ? t.via.replace('iNaturalist', 'Wikimedia Commons') : t.via);
export const LICENCAS = { 'cc-by': 'CC BY', 'cc-by-sa': 'CC BY-SA', cc0: 'CC0', 'cc-by-nc': 'CC BY-NC' };
// nome da licença no idioma da página (pd = domínio público, 18/12/2026)
// foto editada para tirar o rosto de alguém: a licença pede avisar a mudança (24/12/2026)
const ALTERACOES = {
  recortada: { pt: 'recortada', en: 'cropped', es: 'recortada', zh: '已裁剪' },
  'rosto desfocado': { pt: 'rosto desfocado', en: 'face blurred', es: 'rostro desenfocado', zh: '面部已模糊' },
};
export const licencaFoto = (t, foto) => (foto.licenca === 'pd' ? t.dominioPublico : LICENCAS[foto.licenca] || foto.licenca)
  + (foto.alteracao ? `, ${ALTERACOES[foto.alteracao]?.[t.locale.slice(0, 2)] || foto.alteracao}` : '');

export function dataCurta(lang, iso) {
  return new Date(iso).toLocaleDateString(T[lang].locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' });
}
