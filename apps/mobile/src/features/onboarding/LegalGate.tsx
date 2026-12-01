import { Linking, View } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { LEGAL_URLS, acceptLegal, legalAccepted, logout, signedInRemote, useApp, usePrefs } from '@td/core';

/** Contas que ainda não aceitaram a versão atual dos Termos e da Privacidade (ou quando o texto muda) precisam aceitar para continuar. */
export function LegalGate() {
  const legal = usePrefs((s) => s.legal);
  if (legalAccepted({ legal })) return null;
  const leave = () => { if (signedInRemote()) void logout(() => useApp.getState().resetDemo()); else useApp.getState().resetDemo(); };
  return (
    <Portal>
      <Dialog visible dismissable={false}>
        <Dialog.Title>Termos de Uso e Privacidade</Dialog.Title>
        <Dialog.Content style={{ gap: 8 }}>
          <Text>Para continuar, leia e aceite os documentos abaixo{legal ? ' (atualizamos o texto)' : ''}.</Text>
          <View style={{ gap: 4 }}>
            <Text style={{ textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(LEGAL_URLS.terms)}>Termos de Uso</Text>
            <Text style={{ textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(LEGAL_URLS.privacy)}>Política de Privacidade</Text>
          </View>
          <Text variant="bodySmall" style={{ opacity: 0.7 }}>O T&D está em versão alfa: algumas funcionalidades ainda não estão completas. Você declara ter 13 anos ou mais.</Text>
        </Dialog.Content>
        <Dialog.Actions><Button onPress={leave}>Sair</Button><Button mode="contained" onPress={acceptLegal}>Li e aceito</Button></Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
