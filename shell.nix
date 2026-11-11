# NixOS: o Electron baixado pelo npm é um binário genérico e não roda aqui (falta libglib etc.).
# Este shell usa o Electron empacotado pelo nixpkgs; o pacote npm "electron" passa a apontar para ele.
{ pkgs ? import <nixpkgs> { } }:
pkgs.mkShell {
  packages = with pkgs; [ nodejs pnpm electron ];
  ELECTRON_SKIP_BINARY_DOWNLOAD = "1";
  ELECTRON_OVERRIDE_DIST_PATH = "${pkgs.electron}/libexec/electron";
}
