// Gera as páginas legais estáticas da landing (termos, privacidade, cookies). Edite os textos aqui e rode: node scripts/gen-legal.mjs
import { writeFileSync } from 'node:fs';

const VERSION = '2026-12-02', WHEN = '2 de dezembro de 2026';
// >>> PREENCHER antes de divulgar: quem responde pelo serviço e o canal de contato (LGPD art. 41: encarregado).
const OWNER = 'Gabriel Freitas dos Santos (CPF 141.331.969-61) e Gabriel Caldeira Prêstes (CPF 114.433.369-55)';
const EMAIL = 'contato@tablesanddices.com.br';

const css = `
:root{--primary:#6750A4;--bg:#FEF7FF;--surface:#F3EDF7;--on:#1D1B20;--var:#49454F;--line:#CAC4D0;--warn:#FFD8E4;--on-warn:#31111D}
@media (prefers-color-scheme:dark){:root{--primary:#D0BCFF;--bg:#141218;--surface:#211F26;--on:#E6E0E9;--var:#CAC4D0;--line:#49454F;--warn:#633B48;--on-warn:#FFD8E4}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--on);font:16px/1.65 Roboto,system-ui,sans-serif}
a{color:var(--primary)}.wrap{max-width:780px;margin:0 auto;padding:0 20px}
header{border-bottom:1px solid var(--line)}header .wrap{display:flex;gap:16px;align-items:center;height:60px}
header a.brand{font-weight:700;text-decoration:none;color:var(--on)}header nav{margin-left:auto;display:flex;gap:14px;font-size:14px}
h1{font-size:32px;margin:32px 0 4px;line-height:1.2}h2{font-size:20px;margin:32px 0 8px}p,li{color:var(--on)}li{margin:4px 0}
.meta{color:var(--var);font-size:14px;margin-bottom:24px}.note{background:var(--warn);color:var(--on-warn);padding:14px 16px;border-radius:14px;margin:20px 0;font-size:15px}
table{border-collapse:collapse;width:100%;font-size:15px;margin:12px 0}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}th{background:var(--surface)}
footer{margin:48px 0;color:var(--var);font-size:14px}`;

const page = (file, title, body) => writeFileSync(`site/landing/${file}`, `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · T&amp;D</title><meta name="robots" content="index,follow"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${css}</style></head><body>
<header><div class="wrap"><a class="brand" href="/">T&amp;D · Tables and Dices</a><nav><a href="/termos">Termos de Uso</a><a href="/privacidade">Privacidade</a><a href="/cookies">Cookies</a><a href="/app/">Abrir o app</a></nav></div></header>
<main class="wrap"><h1>${title}</h1><p class="meta">Versão ${VERSION} · em vigor desde ${WHEN}</p>
${body}
<footer>Dúvidas sobre este documento? Escreva para <a href="mailto:${EMAIL}">${EMAIL}</a>.</footer></main>
<script src="/consent.js" defer></script></body></html>
`);

const notice = `<p class="note"><strong>Versão alfa.</strong> O T&amp;D está em desenvolvimento: algumas funcionalidades ainda não existem ou não estão totalmente integradas, e podem mudar ou falhar. Faça cópias do que for importante (há exportação de dados em Configurações).</p>`;

page('termos.html', 'Termos de Uso', `
${notice}
<p>Estes Termos de Uso regem o uso do <strong>Tables and Dices</strong> ("T&amp;D", "serviço"), plataforma para jogar RPG de mesa com mapas, dados, fichas, notas, chat e chamadas de voz e vídeo, em site, aplicativo instalável (PWA) e aplicativos futuros. O serviço é oferecido por ${OWNER} ("nós"). Ao criar uma conta ou usar o serviço, você declara que leu e concorda com estes Termos e com a <a href="/privacidade">Política de Privacidade</a>.</p>

<h2>1. Quem pode usar</h2>
<ul><li>Você precisa ter <strong>13 anos ou mais</strong>. Se tiver menos de 18, declara ter autorização de pelo menos um responsável legal.</li>
<li>Você fornece dados verdadeiros no cadastro, mantém sua senha em sigilo e responde pelo que acontece na sua conta.</li>
<li>É possível usar o app em <strong>modo local</strong>, sem conta: os dados ficam só no seu aparelho e não são enviados aos nossos servidores.</li></ul>

<h2>2. Estado do serviço (alfa)</h2>
<p>O T&amp;D está em fase <strong>alfa</strong>. Funcionalidades podem estar ausentes, incompletas ou instáveis; dados podem ser perdidos em falhas ou migrações; o serviço pode ser interrompido, alterado ou encerrado. Não garantimos disponibilidade ininterrupta nem ausência de erros. Mantenha cópias do que for importante.</p>

<h2>3. Seu conteúdo</h2>
<ul><li>Você continua dono de tudo o que cria ou envia (mesas, personagens, mapas, notas, mensagens, imagens, áudios e arquivos).</li>
<li>Para operar o serviço, você nos concede uma licença <strong>não exclusiva, gratuita e limitada</strong> para armazenar, processar, transmitir e exibir esse conteúdo <strong>apenas</strong> para prestar o serviço a você e às pessoas com quem você escolher compartilhar (membros da mesa, contatos, conversas).</li>
<li>Você declara ter direito de usar o que envia. Não envie conteúdo de terceiros (músicas, imagens, livros e regras de sistemas) sem autorização do titular; você é responsável por esse conteúdo.</li>
<li>Marcas e regras de jogos de RPG citadas pertencem aos seus titulares; o T&amp;D não é afiliado a eles.</li></ul>

<h2>4. Uso aceitável</h2>
<p>É proibido: (a) violar leis ou direitos de terceiros; (b) enviar conteúdo ilegal, que sexualize menores, incite violência ou ódio, ou assédio, ameaça ou discriminação; (c) fazer spam ou se passar por outra pessoa; (d) tentar acessar contas, dados ou sistemas sem autorização, testar vulnerabilidades sem permissão, sobrecarregar ou interferir no serviço (inclusive com automações abusivas); (e) coletar dados de outros usuários em massa; (f) usar o serviço para distribuir malware.</p>
<p>Ficção, temas sombrios e violência de jogo são esperados em RPG; o limite é o que for ilegal ou direcionado a pessoas reais.</p>

<h2>5. Mesas, mestres e moderação</h2>
<p>Quem cria uma mesa é seu mestre e define cargos e permissões. O mestre pode silenciar ou remover pessoas das chamadas, apagar a mesa e seu conteúdo. Podemos remover conteúdo ou suspender contas que violem estes Termos ou a lei, com aviso quando possível. Para denunciar abusos, escreva para ${EMAIL}.</p>

<h2>6. Chamadas de voz e vídeo</h2>
<p>As chamadas passam por servidores de mídia que operamos para conectar os participantes. Ao entrar numa chamada você sabe que as demais pessoas ouvem e veem o que você transmitir. <strong>Não grave nem divulgue</strong> chamadas sem o consentimento de todos os participantes.</p>

<h2>7. Conta, exportação e exclusão</h2>
<p>Você pode exportar seus dados e apagar sua conta nas Configurações. A exclusão remove seus dados pessoais conforme a <a href="/privacidade">Política de Privacidade</a>, ressalvados registros que a lei nos obrigue a guardar. Podemos suspender ou encerrar contas que descumpram estes Termos.</p>

<h2>8. Propriedade intelectual do T&amp;D</h2>
<p>O código, o design, a marca e os materiais do T&amp;D são nossos ou licenciados a nós. Estes Termos não transferem nenhum direito sobre eles além do direito de usar o serviço.</p>

<h2>9. Responsabilidade</h2>
<p>O serviço é oferecido "como está", sem garantias de adequação a um fim específico, na extensão permitida pela lei. Na medida permitida pela lei, e sem afastar direitos que a legislação (incluindo o Código de Defesa do Consumidor) assegure a você, não respondemos por danos indiretos, lucros cessantes ou perda de dados decorrentes de falhas, indisponibilidade ou conteúdo de terceiros. Você responde pelo conteúdo que publica e pelos danos que causar a terceiros pelo uso do serviço.</p>

<h2>10. Alterações</h2>
<p>Podemos atualizar estes Termos. Mudanças relevantes serão informadas no app ou por e-mail, e a continuidade do uso após o aviso indica concordância. Se você não concordar, deve parar de usar o serviço e pode apagar a conta.</p>

<h2>11. Lei aplicável e foro</h2>
<p>Estes Termos são regidos pelas leis do Brasil. Fica eleito o foro do seu domicílio para dirimir controvérsias de consumo; nos demais casos, o foro da comarca de Florianópolis/SC.</p>

<h2>12. Contato</h2>
<p>${EMAIL}</p>
`);

page('privacidade.html', 'Política de Privacidade', `
${notice}
<p>Esta política explica como o <strong>Tables and Dices</strong> trata dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018, "LGPD"). O <strong>controlador</strong> é ${OWNER}. Contato do encarregado/privacidade: <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>

<h2>1. Modo local x conta online</h2>
<p>No <strong>modo local</strong> ("Entrar sem conta") tudo fica no armazenamento do seu navegador/aparelho e <strong>não é enviado</strong> aos nossos servidores. Ao <strong>criar uma conta</strong>, os dados abaixo passam a ser tratados nos nossos servidores.</p>

<h2>2. Dados que tratamos, para quê e com que base legal</h2>
<table><tr><th>Dados</th><th>Finalidade</th><th>Base legal (LGPD art. 7º)</th></tr>
<tr><td>Cadastro: nome, identificador (@), e-mail, senha (guardada apenas como hash), foto/cor do avatar, fuso, bio e pronomes (opcionais)</td><td>Criar e autenticar a conta, mostrar você a outros usuários, recuperar acesso</td><td>Execução de contrato (V)</td></tr>
<tr><td>Conteúdo: mesas, personagens, fichas, notas, eventos, mapas, mensagens, imagens, áudios e arquivos que você cria ou envia</td><td>Prestar o serviço e sincronizar entre seus aparelhos e as pessoas com quem você compartilha</td><td>Execução de contrato (V)</td></tr>
<tr><td>Chamadas de voz/vídeo: mídia em tempo real transmitida pelos servidores de chamada e estado da sala (quem está, mudo, câmera)</td><td>Conectar os participantes. Não gravamos áudio nem vídeo.</td><td>Execução de contrato (V)</td></tr>
<tr><td>Dados técnicos: endereço IP, tipo de navegador/aparelho, datas e horários de acesso, registros de erro</td><td>Segurança, prevenção a abuso e fraude, limitação de taxa, diagnóstico</td><td>Legítimo interesse (IX) e cumprimento de obrigação legal (II — Marco Civil da Internet, guarda de registros de acesso)</td></tr>
<tr><td>Preferências e sessão guardadas no seu aparelho (veja <a href="/cookies">Cookies</a>)</td><td>Manter você conectado e lembrar configurações</td><td>Execução de contrato (V) / estritamente necessário</td></tr></table>
<p>Não vendemos seus dados, não fazemos publicidade direcionada e não usamos ferramentas de análise de comportamento de terceiros. Não tratamos dados pessoais sensíveis de propósito; evite colocá-los em mensagens, fichas e notas.</p>

<h2>3. Com quem compartilhamos</h2>
<ul><li><strong>Outras pessoas, por sua escolha:</strong> membros das suas mesas, contatos e conversas veem o que você compartilha neles (por exemplo, nome, avatar e mensagens).</li>
<li><strong>Operadores que nos prestam serviço:</strong> provedor de hospedagem/CDN e proteção de rede (Cloudflare) e a infraestrutura de servidores que operamos para a API, o banco de dados e as chamadas. O site também carrega fontes do Google Fonts, o que expõe seu IP ao Google ao abrir a página.</li>
<li><strong>Autoridades</strong>, quando a lei ou ordem judicial exigir.</li></ul>
<p>Alguns desses provedores podem tratar dados fora do Brasil. Nesses casos, adotamos as salvaguardas da LGPD (art. 33), como cláusulas contratuais e provedores com padrões adequados de proteção.</p>

<h2>4. Por quanto tempo guardamos</h2>
<ul><li>Dados da conta e conteúdo: enquanto a conta existir.</li>
<li>Ao <strong>apagar a conta</strong>, removemos seus dados pessoais e conteúdo dos sistemas ativos; as cópias de segurança diárias do banco de dados são mantidas por 7 dias e depois eliminadas, e arquivos enviados que ficarem sem uso são removidos após um período de carência de 7 dias. Conteúdo compartilhado em mesas de outras pessoas pode permanecer nelas de forma desvinculada do seu perfil.</li>
<li>Registros de acesso: pelo prazo legal (mínimo de 6 meses, Marco Civil da Internet, art. 15) e depois eliminados.</li></ul>

<h2>5. Seus direitos (LGPD art. 18)</h2>
<p>Você pode, a qualquer momento: confirmar se tratamos seus dados; acessá-los; corrigi-los; pedir anonimização, bloqueio ou eliminação de dados desnecessários; portabilidade; saber com quem compartilhamos; revogar consentimento (quando houver); e se opor a tratamento feito com base em legítimo interesse. <strong>No app:</strong> Configurações → Segurança permite exportar seus dados e apagar a conta. Para outros pedidos, escreva para <a href="mailto:${EMAIL}">${EMAIL}</a>; respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>

<h2>6. Crianças e adolescentes</h2>
<p>O serviço não é destinado a menores de 13 anos e não coletamos dados deles de propósito; se soubermos de uma conta assim, vamos removê-la. Adolescentes de 13 a 17 anos usam o serviço com autorização de um responsável, e tratamos os dados dele sempre no seu melhor interesse, como determina a LGPD (art. 14).</p>

<h2>7. Segurança</h2>
<p>Usamos conexão criptografada (HTTPS/WSS), senhas armazenadas apenas como hash, controle de acesso por mesa e permissões, e limitação de taxa. Nenhum sistema é 100% seguro; em caso de incidente que possa causar risco relevante, comunicaremos você e a ANPD conforme a lei.</p>

<h2>8. Mudanças</h2>
<p>Podemos atualizar esta política; a versão em vigor e sua data ficam no topo desta página, e mudanças relevantes serão avisadas no app.</p>
`);

page('cookies.html', 'Política de Cookies e armazenamento local', `
<p>O T&amp;D usa apenas <strong>armazenamento essencial</strong> no seu navegador ou aparelho. <strong>Não usamos cookies de publicidade, rastreamento ou análise.</strong></p>
<h2>O que guardamos e por quê</h2>
<table><tr><th>Item</th><th>Onde</th><th>Para quê</th><th>Duração</th></tr>
<tr><td>Sessão da conta (tokens de acesso)</td><td>Armazenamento local (localStorage)</td><td>Manter você conectado</td><td>Até sair da conta</td></tr>
<tr><td>Dados do app (mesas, notas, fichas, mapas, arquivos), preferências e filas de sincronização</td><td>localStorage e IndexedDB</td><td>Funcionar sem internet e sincronizar depois</td><td>Até você limpar os dados do site ou apagar a conta</td></tr>
<tr><td>Cache do aplicativo instalável (service worker)</td><td>Cache do navegador</td><td>Abrir rápido e offline</td><td>Atualizado a cada versão</td></tr>
<tr><td>Sua escolha neste aviso e a aceitação dos Termos</td><td>localStorage</td><td>Não perguntar de novo</td><td>Até limpar os dados do site</td></tr>
<tr><td>Fontes do Google Fonts (só no site)</td><td>Requisição a fonts.googleapis.com</td><td>Exibir a tipografia</td><td>Cache do navegador</td></tr></table>
<p>Esses itens são <strong>estritamente necessários</strong> ao funcionamento que você pediu, por isso não dependem de consentimento; mostramos um aviso apenas para informar. Você pode apagá-los nas configurações do navegador (isso desconecta você e, no modo local, apaga seus dados do aparelho).</p>
<p>Se um dia adicionarmos cookies de análise ou terceiros, pediremos seu consentimento antes. Mais detalhes na <a href="/privacidade">Política de Privacidade</a>.</p>
`);
console.log('páginas legais geradas');
