import { Link } from "wouter";
import { COMPANY, companyKind } from "../../data/company";
import { DATA_REQUEST_DAYS } from "../../shared/prazos";
import { DocPage, type Item } from "./DocPage";

/**
 * Política de Privacidade. Cada afirmação descreve o que o código faz hoje (contato, aviso no Telegram, contagem de
 * visitas, prazos de server/index.ts e shared/prazos.ts). Mudou o comportamento, mude o texto no mesmo commit.
 */
const ITEMS: Item[] = [
  {
    id: "responsavel",
    title: "Quem é o responsável e o que esta política cobre",
    body: (
      <>
        <p>{COMPANY.name}, {companyKind()}, em {COMPANY.place}, é o controlador dos dados tratados neste site: quem decide como e para que eles são usados, nos termos da Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).</p>
        <p>O canal para assuntos de privacidade é o <Link href="/contato">formulário de contato</Link>. Quem responde sou eu.</p>
        <p>Esta política vale para as páginas de apresentação da {COMPANY.brand}. Os sites de venda do Comandiva e do Tecnocel têm política própria, que você deve ler antes de contratar. Outros sistemas e páginas podem ter regras próprias.</p>
      </>
    ),
  },
  {
    id: "dados",
    title: "Quais dados são tratados",
    body: (
      <>
        <p><strong>O que você envia no formulário:</strong></p>
        <ul>
          <li>nome e e-mail (obrigatórios, para eu saber quem escreveu e poder responder);</li>
          <li>WhatsApp (opcional);</li>
          <li>a mensagem (obrigatória).</li>
        </ul>
        <p>Sem os campos obrigatórios o contato não é enviado. O resto do site funciona sem que você informe nada.</p>
        <p><strong>O que é técnico:</strong> o endereço IP é usado só na memória do servidor, por pouco tempo, para limitar envios e acessos repetidos. Ele não é gravado junto com o contato. A empresa de hospedagem pode manter registros técnicos próprios que contenham o IP.</p>
        <p><strong>O que não deve ser enviado:</strong> senhas, documentos, dados bancários, dados de saúde ou outros dados sensíveis, e dados de outras pessoas sem autorização delas. Se isso chegar, posso apagar a mensagem.</p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies e medição de visitas",
    body: (
      <>
        <p>As páginas públicas não usam cookies e não guardam informações no seu navegador. Por isso não há banner de cookies. Só o painel restrito do responsável usa um cookie, para manter o login dele.</p>
        <p>O site conta quantas vezes cada página foi aberta em cada dia. A contagem é feita no próprio servidor, não registra IP, aparelho nem navegador e não identifica você. Ela é apagada depois de 24 meses. Não há ferramenta de terceiros de medição nem de publicidade.</p>
      </>
    ),
  },
  {
    id: "finalidade",
    title: "Para que são usados e com qual base legal",
    body: (
      <>
        <ul>
          <li><strong>Responder a você e tratar de uma possível contratação:</strong> procedimentos preliminares a um contrato, a seu pedido (LGPD, art. 7º, V).</li>
          <li><strong>Responder a contatos sobre outros assuntos:</strong> legítimo interesse em atender quem me escreve, limitado ao que você enviou (art. 7º, IX).</li>
          <li><strong>Enviar a cópia do contato ao Telegram:</strong> somente com o seu consentimento, em caixa separada e opcional (art. 7º, I). Recusar não muda o atendimento, e você pode retirar o consentimento a qualquer momento, pelo formulário, sem custo.</li>
          <li><strong>Proteger o site contra abuso, spam e ataques:</strong> legítimo interesse (art. 7º, IX).</li>
          <li><strong>Atender a pedidos sobre dados pessoais e a ordens de autoridades:</strong> cumprimento de obrigação legal (art. 7º, II).</li>
          <li><strong>Defender direitos em processo judicial, administrativo ou arbitral:</strong> exercício regular de direitos (art. 7º, VI).</li>
        </ul>
        <p>Não envio publicidade, não vendo dados, não monto perfis e não tomo decisões automatizadas sobre você.</p>
      </>
    ),
  },
  {
    id: "compartilhamento",
    title: "Onde ficam, com quem passam e envio para fora do Brasil",
    body: (
      <>
        <ul>
          <li><strong>Hostinger:</strong> hospeda o servidor onde fica o banco de dados.</li>
          <li><strong>Telegram:</strong> se você marcar a autorização no formulário, uma cópia do contato (nome, e-mail, WhatsApp e mensagem) vai para a minha conta, para eu ler e responder mais rápido. O Telegram é uma empresa estrangeira, pode guardar esses dados fora do Brasil e segue a própria política de privacidade. A base é o seu consentimento específico (LGPD, arts. 7º, I, e 33, VIII). Sem a autorização, o Telegram me avisa apenas que há um contato novo, sem nenhum dado seu.</li>
          <li><strong>E-mail ou WhatsApp:</strong> se eu responder por um desses canais, a conversa passa também pela empresa que o fornece.</li>
          <li><strong>Autoridades:</strong> somente quando a lei ou uma ordem válida exigir, e no limite do que for exigido.</li>
        </ul>
        <p>Cópias de segurança do banco ficam no servidor e podem ficar também no meu computador.</p>
      </>
    ),
  },
  {
    id: "prazo",
    title: "Por quanto tempo",
    body: (
      <>
        <ul>
          <li><strong>Banco de dados:</strong> o contato é apagado automaticamente depois de 12 meses.</li>
          <li><strong>Telegram (só se você autorizou):</strong> apago a cópia manualmente dentro dos mesmos 12 meses, ou antes, se você retirar a autorização.</li>
          <li><strong>Cópias de segurança:</strong> as automáticas são substituídas em sequência. As feitas à mão, inclusive no meu computador, são apagadas por mim. Nenhuma deve conter o contato por mais de 30 dias depois de ele sair do banco.</li>
        </ul>
        <p>Você pode pedir a exclusão antes. Posso guardar por mais tempo, à parte, só o necessário para cumprir a lei ou para me defender em caso de disputa, ameaça ou fraude, enquanto isso for necessário. Se o contato virar uma contratação, os dados do contrato seguem os prazos informados nele e na lei.</p>
      </>
    ),
  },
  {
    id: "seguranca",
    title: "Segurança",
    body: (
      <>
        <p>O site usa conexão cifrada (HTTPS). Os contatos só são vistos com login, em um painel restrito, e as cópias de segurança ficam em locais de acesso restrito.</p>
        <p>Nenhum sistema é imune a falhas. Se houver um incidente que possa causar risco ou dano relevante a você, comunicarei você e a Autoridade Nacional de Proteção de Dados (ANPD), como a lei determina.</p>
      </>
    ),
  },
  {
    id: "direitos",
    title: "Seus direitos e como exercê-los",
    body: (
      <>
        <p>A LGPD (art. 18) garante a você, sem custo:</p>
        <ul>
          <li>confirmar se trato dados seus e ter acesso a eles;</li>
          <li>corrigir dados incompletos, errados ou desatualizados;</li>
          <li>pedir anonimização, bloqueio ou eliminação do que for desnecessário, excessivo ou irregular;</li>
          <li>pedir a portabilidade, conforme a regulamentação da ANPD;</li>
          <li>saber com quem os dados foram compartilhados;</li>
          <li>opor-se a um tratamento que descumpra a lei;</li>
          <li>quando houver consentimento, saber o que acontece se você negar, revogá-lo e pedir a eliminação dos dados.</li>
        </ul>
        <p>Escreva pelo <Link href="/contato">formulário</Link>, com o mesmo e-mail usado no contato, e diga que é um pedido sobre dados pessoais. Respondo em até {DATA_REQUEST_DAYS} dias. Para não entregar dados à pessoa errada, posso pedir uma confirmação simples de que o pedido é seu. Se eu não puder atender a alguma parte, explico o motivo.</p>
        <p>Você também pode reclamar à ANPD, em <a href="https://www.gov.br/anpd" target="_blank" rel="noopener noreferrer">gov.br/anpd<span className="sr-only"> (abre em nova aba)</span></a>, e aos órgãos de defesa do consumidor.</p>
      </>
    ),
  },
  {
    id: "menores",
    title: "Crianças e adolescentes",
    body: <p>Este site apresenta serviços de desenvolvimento de sistemas e não é dirigido a menores de 18 anos. Se você é menor, não envie o formulário: peça que seu responsável escreva. Se eu perceber que recebi dados de uma criança ou de um adolescente sem a participação do responsável, apago o contato, salvo o que a lei mandar guardar.</p>,
  },
  {
    id: "alteracoes",
    title: "Alterações desta política",
    body: <p>Quando algo mudar, atualizo o texto, a data e a versão no topo desta página. Uma mudança não autoriza usar dados já enviados para finalidade incompatível com a informada na época. Se isso for necessário, aviso antes e, quando a lei exigir, peço o seu consentimento.</p>,
  },
];

export function Privacy() {
  return (
    <DocPage
      route="/privacidade"
      title="Política de Privacidade"
      intro={`Esta política explica, em linguagem simples, quais dados o site da ${COMPANY.brand} trata, para que usa, onde guarda e como você exerce os seus direitos.`}
      items={ITEMS}
    />
  );
}
