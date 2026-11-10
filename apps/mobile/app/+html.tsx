import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/** HTML raiz da versão web: barras de rolagem finas e discretas (no lugar das nativas do navegador). */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: `
          * { scrollbar-width: thin; scrollbar-color: rgba(128,128,128,.45) transparent; }
          *::-webkit-scrollbar { width: 10px; height: 10px; }
          *::-webkit-scrollbar-track, *::-webkit-scrollbar-corner { background: transparent; }
          *::-webkit-scrollbar-thumb { background: rgba(128,128,128,.45); border-radius: 8px; border: 2px solid transparent; background-clip: content-box; }
          *::-webkit-scrollbar-thumb:hover { background: rgba(128,128,128,.75); background-clip: content-box; }
        ` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
