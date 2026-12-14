// Textos das páginas institucionais. Cada seção: { h: título, id?, p: [parágrafos], li: [itens] }.
// Em pt, o texto original; nos outros idiomas, tradução automática ainda não revisada.
// Não prometer o que ainda não está pronto. Se entrar GoatCounter ou cookie, atualizar a privacidade.

const EMAIL = 'contato.biodiversidadebrasil@gmail.com';
export { EMAIL };

export const SEGUIR = {
  pt: { titulo: 'Como seguir', desc: 'Onde acompanhar a Biodiversidade do Brasil: redes, canais e RSS.',
    intro: 'As novidades saem primeiro nas redes. O site vem depois e guarda tudo o que já saiu, organizado e com fontes.',
    rss: 'RSS é um jeito de receber as novidades de um site sem depender de rede social nem de algoritmo. Você copia o endereço abaixo e cola num leitor de RSS (por exemplo, Feedly, Inoreader ou o app de notícias do celular). Cada espécie ou fato novo do site aparece lá.' },
  en: { titulo: 'Follow', desc: 'Where to follow Biodiversidade do Brasil: networks, channels and RSS.',
    intro: 'News comes out first on our social networks. The website comes later and keeps everything already posted, organized and with sources.',
    rss: "RSS lets you get a website's updates without depending on a social network or an algorithm. Copy the address below into an RSS reader (for example Feedly, Inoreader or your phone's news app). Every new species or fact on the site shows up there." },
  es: { titulo: 'Cómo seguir', desc: 'Dónde seguir a Biodiversidade do Brasil: redes, canales y RSS.',
    intro: 'Las novedades salen primero en las redes. El sitio viene después y guarda todo lo que ya se publicó, organizado y con fuentes.',
    rss: 'RSS es una forma de recibir las novedades de un sitio sin depender de redes sociales ni de algoritmos. Copia la dirección de abajo y pégala en un lector de RSS (por ejemplo Feedly, Inoreader o la app de noticias del celular). Cada especie o dato nuevo del sitio aparece allí.' },
  zh: { titulo: '关注我们', desc: '在哪里关注 Biodiversidade do Brasil：社交网络、频道和 RSS。',
    intro: '新内容首先发布在社交网络上。网站随后整理收录所有已发布的内容，并附有来源。',
    rss: 'RSS 是一种无需依赖社交网络或算法即可获取网站更新的方式。把下面的地址复制到 RSS 阅读器（例如 Feedly、Inoreader 或手机上的新闻应用）中，网站上的每个新物种或新知识都会出现在那里。' },
};

export const SOBRE = {
  pt: { titulo: 'Sobre a Biodiversidade do Brasil', curto: 'Sobre', desc: 'Quem somos, como os fatos são revisados e como falar com a gente.', secoes: [
    { p: ['A Biodiversidade do Brasil (@biodiverbrasil) é um projeto pessoal e sem fins comerciais que divulga espécies da fauna, da flora e dos fungos do Brasil: uma espécie por dia nas redes, com uma curiosidade, a foto e a fonte.'] },
    { h: 'Para que serve este site', p: ['As novidades saem primeiro nas redes. Este site guarda o que já saiu, organizado por espécie e com as fontes de cada fato, para quem quer ler com calma, procurar uma espécie ou usar em sala de aula.'] },
    { h: 'Como os fatos são revisados', id: 'revisao', li: [
      'Cada fato vem de uma fonte conferível (artigos, órgãos públicos, museus, instituições de pesquisa), com o link ao lado.',
      'Scripts automáticos buscam e agrupam os dados de várias bases, integrando as informações. Mas tudo é revisado por um humano antes de ser publicado.',
      'O status de conservação segue a avaliação nacional do ICMBio, com a fonte indicada em cada espécie.',
      'Viu um erro? Escreva para o contato abaixo, com o nome da espécie e a fonte, que a gente confere.'] },
    { h: 'Idiomas', p: ['O texto original é em português. As versões em inglês, espanhol e chinês foram traduzidas automaticamente e não são versões oficiais.'] },
    { h: 'Ajude a revisar as traduções', id: 'voluntarios', email: true, p: ['As versões em inglês, espanhol e chinês são automáticas. Se você domina um desses idiomas e quer ajudar como voluntário, escreva para a gente dizendo qual idioma. Antes de começar, combinamos como funciona a colaboração.'] },
    { h: 'Fotos', p: ['As fotos vêm de bancos com licença livre (Creative Commons), principalmente do iNaturalist, sempre com o nome do autor e a licença. Se você é autor de uma imagem e quer correção ou remoção, escreva para o contato.'] },
    { h: 'Contato', email: true } ] },
  en: { titulo: 'About Biodiversidade do Brasil', curto: 'About', desc: 'Who we are, how the facts are reviewed and how to reach us.', secoes: [
    { p: ["Biodiversidade do Brasil (@biodiverbrasil) is a personal, non-commercial project that shares Brazil's wildlife, plants and fungi: one species a day on social networks, with a curious fact, a photo and a source."] },
    { h: 'What this website is for', p: ['News comes out first on our social networks. This website keeps what has already been posted, organized by species and with the sources of each fact, for anyone who wants to read calmly, look up a species or use it in class.'] },
    { h: 'How the facts are reviewed', id: 'revisao', li: [
      'Every fact comes from a verifiable source (papers, public agencies, museums, research institutions), linked next to it.',
      'Automated scripts fetch and group data from several databases, bringing the information together. But everything is reviewed by a human before it is published.',
      "Conservation status follows Brazil's national assessment by ICMBio, with the source shown on each species.",
      'Found a mistake? Write to the contact below with the species name and the source, and we will check it.'] },
    { h: 'Languages', p: ['The original text is in Portuguese. The English, Spanish and Chinese versions were translated automatically and are not official versions.'] },
    { h: 'Help us review the translations', id: 'voluntarios', email: true, p: ['The English, Spanish and Chinese versions are automatic. If you are fluent in one of these languages and would like to help as a volunteer, write to us and tell us which one. Before you start, we will agree on how the collaboration works.'] },
    { h: 'Photos', p: ['Photos come from freely licensed (Creative Commons) sources, mainly iNaturalist, always credited with the author and license. If you are the author of an image and want it corrected or removed, please write to us.'] },
    { h: 'Contact', email: true } ] },
  es: { titulo: 'Sobre Biodiversidade do Brasil', curto: 'Sobre', desc: 'Quiénes somos, cómo se revisan los datos y cómo contactarnos.', secoes: [
    { p: ['Biodiversidade do Brasil (@biodiverbrasil) es un proyecto personal y sin fines comerciales que divulga especies de la fauna, la flora y los hongos de Brasil: una especie por día en las redes, con una curiosidad, la foto y la fuente.'] },
    { h: 'Para qué sirve este sitio', p: ['Las novedades salen primero en las redes. Este sitio guarda lo que ya se publicó, organizado por especie y con las fuentes de cada dato, para quien quiere leer con calma, buscar una especie o usarla en clase.'] },
    { h: 'Cómo se revisan los datos', id: 'revisao', li: [
      'Cada dato viene de una fuente verificable (artículos, organismos públicos, museos, instituciones de investigación), con el enlace al lado.',
      'Scripts automáticos buscan y agrupan los datos de varias bases, integrando la información. Pero todo es revisado por un humano antes de publicarse.',
      'El estado de conservación sigue la evaluación nacional del ICMBio, con la fuente indicada en cada especie.',
      '¿Viste un error? Escribe al contacto de abajo con el nombre de la especie y la fuente, y lo revisamos.'] },
    { h: 'Idiomas', p: ['El texto original está en portugués. Las versiones en inglés, español y chino fueron traducidas automáticamente y no son versiones oficiales.'] },
    { h: 'Ayúdanos a revisar las traducciones', id: 'voluntarios', email: true, p: ['Las versiones en inglés, español y chino son automáticas. Si dominas uno de estos idiomas y quieres ayudar como voluntario, escríbenos y dinos cuál. Antes de empezar, acordaremos cómo funciona la colaboración.'] },
    { h: 'Fotos', p: ['Las fotos vienen de bancos con licencia libre (Creative Commons), principalmente de iNaturalist, siempre con el nombre del autor y la licencia. Si eres autor de una imagen y quieres una corrección o su retiro, escríbenos.'] },
    { h: 'Contacto', email: true } ] },
  zh: { titulo: '关于 Biodiversidade do Brasil', curto: '关于', desc: '我们是谁、内容如何审核以及如何联系我们。', secoes: [
    { p: ['Biodiversidade do Brasil（@biodiverbrasil）是一个非商业性的个人项目，介绍巴西的动物、植物和真菌：每天在社交网络上发布一个物种，附有一则趣闻、照片和来源。'] },
    { h: '这个网站的用途', p: ['新内容首先发布在社交网络上。本网站收录已发布的内容，按物种整理并附上每条知识的来源，方便大家安静阅读、查找物种或在课堂上使用。'] },
    { h: '我们如何审核内容', id: 'revisao', li: [
      '每条知识都来自可查证的来源（论文、政府机构、博物馆、研究机构），并在旁边附上链接。',
      '自动化脚本从多个数据库获取并整合数据。但所有内容在发布前都经过人工审核。',
      '保护状况依据巴西 ICMBio 的国家评估，并在每个物种页面注明来源。',
      '发现错误？请写信到下方的联系邮箱，注明物种名称和来源，我们会核实。'] },
    { h: '语言', p: ['原文为葡萄牙语。英语、西班牙语和中文版本为机器翻译，并非官方版本。'] },
    { h: '帮助我们审校译文', id: 'voluntarios', email: true, p: ['英语、西班牙语和中文版本均为机器翻译。如果您精通其中一种语言并愿意作为志愿者提供帮助，请写信告诉我们是哪种语言。开始之前，我们会先与您商定合作方式。'] },
    { h: '照片', p: ['照片来自采用自由许可（知识共享）的图库，主要是 iNaturalist，并始终注明作者和许可。如果您是图片作者并希望更正或删除，请与我们联系。'] },
    { h: '联系方式', email: true } ] },
};

export const PRIVACIDADE = {
  pt: { titulo: 'Política de privacidade', desc: 'Política de privacidade da Biodiversidade do Brasil.', data: 'Biodiversidade do Brasil (@biodiverbrasil) · atualizada em 09/12/2026', secoes: [
    { p: ['A Biodiversidade do Brasil (biodiverbrasil.com.br) é um projeto pessoal e sem fins comerciais de divulgação científica sobre espécies brasileiras. Uma ferramenta editorial de código aberto prepara os rascunhos dos posts, e o responsável pelo projeto revisa e aprova cada publicação, uma por uma, antes que ela saia.'] },
    { h: 'Este site', li: [
      'Não usa cookies, não tem login, formulário nem publicidade.',
      'Conta as visitas de forma anônima e agregada com o Cloudflare Web Analytics, que não usa cookies nem identifica quem visita (páginas vistas, país, tipo de aparelho e de onde a visita veio).',
      'As fontes, imagens e o código são servidos pelo próprio site. Os links para redes sociais só levam você até elas quando você clica.'] },
    { h: 'A ferramenta de publicação', li: [
      'É de uso interno do projeto: não é oferecida a outras pessoas e não tem login para o público.',
      'Acessa somente as contas do próprio projeto nas redes sociais (Bluesky, Mastodon, Telegram e Pinterest), com autorização dada pelo responsável.',
      'Não coleta, não guarda, não compartilha e não vende dados de outras pessoas, seguidores ou visitantes.'] },
    { h: 'Pinterest', id: 'pinterest', li: [
      'A ferramenta publica apenas Pins originais do projeto na conta comercial do próprio projeto (pinterest.com/biodiverbrasil). Cada Pin é revisado e aprovado manualmente pelo responsável antes de ser criado; nada é publicado sem essa aprovação.',
      'Permissões usadas: user_accounts:read (confirmar a conta conectada), boards:read e boards:write (ver e usar as pastas do projeto), pins:read e pins:write (criar os Pins aprovados e confirmar que foram criados).',
      'Dos dados devolvidos pela API do Pinterest, guardamos só os identificadores dos Pins que nós mesmos criamos, para não publicar repetido. Não lemos, não guardamos e não compartilhamos dados de outros usuários do Pinterest, e a ferramenta não segue, comenta nem salva Pins de outras pessoas.',
      'O responsável pode revogar o acesso a qualquer momento no Pinterest, em Configurações → Segurança e login → Apps conectados; o token salvo é então apagado.'] },
    { h: 'Onde ficam as credenciais', p: ['Os tokens de acesso ficam guardados como segredos cifrados no GitHub Actions e no computador do responsável. Nunca são publicados. A autorização pode ser revogada a qualquer momento nas configurações de cada rede.'] },
    { h: 'Imagens e créditos', p: ['As fotos vêm de bancos com licença livre (como iNaturalist e Wikimedia Commons), sempre com o crédito e a licença. Se você é autor de uma imagem e quer correção ou remoção, escreva para o contato abaixo.'] },
    { h: 'Contato', email: true } ] },
  en: { titulo: 'Privacy policy', desc: 'Privacy policy of Biodiversidade do Brasil.', data: 'Biodiversidade do Brasil (@biodiverbrasil) · updated December 9, 2026', secoes: [
    { p: ['Biodiversidade do Brasil (biodiverbrasil.com.br) is a personal, non-commercial science-communication project about Brazilian species. An open-source editorial tool prepares draft posts, and the project owner reviews and approves each one individually before it is published.'] },
    { h: 'This website', li: [
      'Uses no cookies, and has no login, forms or ads.',
      'Counts visits anonymously and in aggregate with Cloudflare Web Analytics, which uses no cookies and does not identify visitors (pages viewed, country, device type and where the visit came from).',
      'Fonts, images and code are served by the website itself. Links to social networks only take you there when you click them.'] },
    { h: 'The publishing tool', li: [
      'It is used internally by the project only: it is not offered to other people and has no public login.',
      "It accesses only the project's own accounts (Bluesky, Mastodon, Telegram and Pinterest), authorized by the owner.",
      'It does not collect, store, share or sell data about other people, followers or visitors.'] },
    { h: 'Pinterest', id: 'pinterest', li: [
      "The tool publishes only the project's own original Pins to the project's own business account (pinterest.com/biodiverbrasil). Every Pin is manually reviewed and approved by the owner before it is created; nothing is published without that approval.",
      'Scopes used: user_accounts:read (confirm the connected account), boards:read and boards:write (view and use the project boards), pins:read and pins:write (create the approved Pins and confirm they were created).',
      'Of the data returned by the Pinterest API, we keep only the IDs of the Pins we created ourselves, to avoid duplicates. We do not read, store or share data about other Pinterest users, and the tool does not follow, comment on or save other people\'s Pins.',
      'The owner can revoke access at any time on Pinterest under Settings → Security and logins → Connected apps; the stored token is then deleted.'] },
    { h: 'Credentials', p: ["Access tokens are kept as encrypted secrets in GitHub Actions and on the owner's computer, never published, and can be revoked at any time in each network's settings."] },
    { h: 'Images and credits', p: ['Photos come from freely licensed sources (such as iNaturalist and Wikimedia Commons), always with credit and license. Authors may request correction or removal.'] },
    { h: 'Contact', email: true } ] },
  es: { titulo: 'Política de privacidad', desc: 'Política de privacidad de Biodiversidade do Brasil.', data: 'Biodiversidade do Brasil (@biodiverbrasil) · actualizada el 09/12/2026', secoes: [
    { p: ['Biodiversidade do Brasil es un proyecto personal y sin fines comerciales que divulga especies brasileñas. Una herramienta editorial de código abierto prepara los borradores, y el responsable del proyecto revisa y aprueba cada publicación, una por una, antes de que salga.'] },
    { h: 'Este sitio', li: [
      'No usa cookies y no tiene inicio de sesión, formularios ni publicidad.',
      'Cuenta las visitas de forma anónima y agregada con Cloudflare Web Analytics, que no usa cookies ni identifica a quien visita (páginas vistas, país, tipo de dispositivo y de dónde vino la visita).',
      'Las fuentes, imágenes y el código los sirve el propio sitio. Los enlaces a redes sociales solo te llevan a ellas cuando haces clic.'] },
    { h: 'El programa de publicación', li: [
      'Accede solo a las cuentas del propio proyecto (Bluesky, Mastodon, Telegram y Pinterest), con autorización del responsable. En Pinterest lee los tableros del proyecto y crea Pines en ellos (permisos boards:read, boards:write, pins:read, pins:write, user_accounts:read).',
      'No recopila, guarda, comparte ni vende datos de otras personas, seguidores o visitantes, y no ofrece inicio de sesión al público.',
      'Los tokens de acceso se guardan como secretos cifrados en GitHub Actions y en el computador del responsable, nunca se publican y pueden revocarse en cualquier momento en la configuración de cada red.'] },
    { h: 'Pinterest', id: 'pinterest', li: [
      'La herramienta publica solo Pines originales del proyecto en la cuenta comercial del propio proyecto (pinterest.com/biodiverbrasil). El responsable revisa y aprueba manualmente cada Pin antes de crearlo; nada se publica sin esa aprobación.',
      'De los datos que devuelve la API de Pinterest, guardamos solo los identificadores de los Pines que creamos nosotros, para no repetir. No leemos, guardamos ni compartimos datos de otros usuarios de Pinterest.'] },
    { h: 'Imágenes y créditos', p: ['Las fotos vienen de bancos con licencia libre (como iNaturalist y Wikimedia Commons), siempre con el crédito y la licencia. Los autores pueden pedir corrección o retiro.'] },
    { h: 'Contacto', email: true } ] },
  zh: { titulo: '隐私政策', desc: 'Biodiversidade do Brasil 的隐私政策。', data: 'Biodiversidade do Brasil（@biodiverbrasil）· 更新于 2026 年 12 月 9 日', secoes: [
    { p: ['Biodiversidade do Brasil 是一个非商业性的个人项目，介绍巴西的物种。一个开源的编辑工具负责准备帖子草稿，项目负责人在发布前逐条审核并批准。'] },
    { h: '本网站', li: [
      '不使用 cookie，没有登录、表单或广告。',
      '使用 Cloudflare Web Analytics 以匿名、汇总的方式统计访问量，不使用 cookie，也不识别访客身份（仅统计浏览的页面、国家、设备类型和访问来源）。',
      '字体、图片和代码均由本网站自身提供。只有当您点击社交网络链接时，才会跳转到相应平台。'] },
    { h: '发布程序', li: [
      '只访问项目自己的账号（Bluesky、Mastodon、Telegram 和 Pinterest），并经过负责人授权。在 Pinterest 上读取项目的图板并在其中创建 Pin（权限：boards:read、boards:write、pins:read、pins:write、user_accounts:read）。',
      '不收集、存储、分享或出售他人、关注者或访客的数据，也不提供公开登录。',
      '访问令牌作为加密机密保存在 GitHub Actions 和负责人的电脑中，从不公开，并可随时在各平台的设置中撤销。'] },
    { h: 'Pinterest', id: 'pinterest', li: [
      '该工具只在项目自己的商业账号（pinterest.com/biodiverbrasil）上发布项目的原创 Pin。每个 Pin 在创建前都由负责人人工审核并批准，未经批准不会发布任何内容。',
      '在 Pinterest API 返回的数据中，我们只保存自己创建的 Pin 的编号，以避免重复发布。我们不读取、不保存、也不分享其他 Pinterest 用户的数据。'] },
    { h: '图片与署名', p: ['照片来自采用自由许可的图库（如 iNaturalist 和 Wikimedia Commons），并始终注明作者和许可。作者可要求更正或删除。'] },
    { h: '联系方式', email: true } ] },
};
