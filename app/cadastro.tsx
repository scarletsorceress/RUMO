/**
 * Esta tela foi removida do fluxo da aplicação.
 * O cadastro de usuários agora é feito exclusivamente pelo Administrador
 * através da tela /admin.
 *
 * Este arquivo é mantido apenas para compatibilidade de navegação;
 * qualquer acesso é redirecionado para a tela de login.
 */
import { Redirect } from "expo-router";

export default function CadastroScreen() {
  return <Redirect href="/" />;
}