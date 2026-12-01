// Aviso de cookies/armazenamento: só itens essenciais (sem rastreamento). A escolha vale também para o app (/app/, mesma origem).
(function () {
  try { if (localStorage.getItem('td-cookie-ok')) return; } catch (e) { return; }
  var bar = document.createElement('div');
  bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Aviso de cookies');
  bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:50;max-width:640px;margin:0 auto;padding:14px 16px;border-radius:18px;background:#2B2930;color:#E6E0E9;box-shadow:0 6px 28px rgba(0,0,0,.4);font:14px/1.5 Roboto,system-ui,sans-serif;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
  bar.innerHTML = '<span style="flex:1;min-width:220px">Usamos apenas armazenamento <strong>essencial</strong> (sessão, preferências e modo offline). Sem rastreamento nem publicidade. <a href="/cookies" style="color:#D0BCFF">Saiba mais</a> · <a href="/privacidade" style="color:#D0BCFF">Privacidade</a></span><button type="button" style="border:0;border-radius:20px;padding:10px 20px;background:#D0BCFF;color:#381E72;font:500 14px Roboto,system-ui,sans-serif;cursor:pointer">Entendi</button>';
  bar.querySelector('button').addEventListener('click', function () { try { localStorage.setItem('td-cookie-ok', '1'); } catch (e) {} bar.remove(); });
  function show() { document.body.appendChild(bar); }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
