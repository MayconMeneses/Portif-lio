import { Link } from "wouter";
import { COMPANY, companyKind } from "../../data/company";
import { DocPage, type Item } from "./DocPage";

const ITEMS: Item[] = [
  {
    id: "o-que-e",
    title: "Quem mantém o site e o que ele é",
    body: (
      <>
        <p>Este site é mantido por {COMPANY.name}, {companyKind()}, em {COMPANY.place}, e apresenta os sistemas e projetos desenvolvidos por ele. Aqui não há cadastro de usuários, compra nem pagamento. O canal de contato é o <Link href="/contato">formulário</Link>.</p>
        <p>Ao navegar ou enviar o formulário, você deve respeitar estes termos. Se não concordar com eles, não use o site.</p>
      </>
    ),
  },
  {
    id: "projetos",
    title: "Projetos, propostas e contratação",
    body: (
      <>
        <p>Cada projeto mostra o estágio em que está. As descrições são resumos, as telas podem usar dados fictícios e tudo pode mudar com a evolução do projeto.</p>
        <p>Enviar o formulário não cria contrato nem obriga ninguém a contratar. Preço, prazo, escopo, suporte e garantias valem quando estiverem em proposta ou contrato aceito pelas duas partes.</p>
        <p>Os sites de venda do Comandiva e do Tecnocel têm termos próprios. Se houver diferença, vale para aquela contratação o que estiver no contrato ou nos termos específicos do sistema.</p>
      </>
    ),
  },
  {
    id: "uso",
    title: "Uso permitido e conduta",
    body: (
      <>
        <p>O site é destinado a maiores de 18 anos. É proibido:</p>
        <ul>
          <li>enviar conteúdo ilegal, ofensivo, ameaçador, enganoso ou spam;</li>
          <li>usar dados falsos, passar-se por outra pessoa ou enviar dados de terceiros sem autorização;</li>
          <li>tentar acessar o painel restrito, o servidor ou dados sem autorização, explorar falhas ou contornar limites de segurança;</li>
          <li>sobrecarregar o site, automatizar envios ou distribuir código malicioso.</li>
        </ul>
        <p>Posso bloquear acessos, descartar mensagens e guardar o necessário para apurar abusos e acionar as autoridades. Se você encontrar uma falha de segurança, avise pelo formulário, sem explorá-la nem divulgá-la antes da correção.</p>
      </>
    ),
  },
  {
    id: "identidade",
    title: "Nome, foto e contatos falsos",
    body: (
      <>
        <p>Meu nome e minha foto aparecem aqui só para apresentar o meu trabalho. É proibido usá-los, ou usar a marca {COMPANY.brand}, para criar perfis, sites, anúncios ou mensagens falsas, sugerir parceria que não existe ou aplicar golpes. Também é proibido coletar meus dados pessoais neste site para spam, venda de listas ou perseguição.</p>
        <p>Por este site não peço senha, código de verificação nem pagamento. Se receber uma mensagem suspeita em meu nome, não pague nem informe dados: confirme antes pelo <Link href="/contato">formulário</Link>.</p>
      </>
    ),
  },
  {
    id: "propriedade",
    title: "Propriedade intelectual",
    body: (
      <>
        <p>O nome, a marca, o logotipo, os textos, as imagens e o desenho deste site pertencem ao autor ou são usados com autorização, e são protegidos por lei. Você pode acessar, compartilhar o link e citar trechos com indicação da fonte. Copiar ou explorar comercialmente o conteúdo depende de autorização por escrito, salvo o que a lei permitir.</p>
        <p>O código publicado no GitHub segue a licença de cada repositório. Nomes e marcas de terceiros, como os das tecnologias citadas, pertencem aos seus donos, e a citação não indica parceria.</p>
        <p>Se algum conteúdo daqui violar um direito seu, escreva pelo formulário com o endereço da página e a explicação. Analisarei o pedido e, se for o caso, corrigirei ou retirarei o conteúdo.</p>
      </>
    ),
  },
  {
    id: "links",
    title: "Links externos",
    body: <p>O site tem links para páginas de terceiros, como GitHub, LinkedIn e Instagram, e para outros endereços do autor. Cada página segue as próprias regras. Não controlo o conteúdo, a segurança nem a disponibilidade das páginas de terceiros.</p>,
  },
  {
    id: "disponibilidade",
    title: "Disponibilidade e responsabilidade",
    body: (
      <>
        <p>O site é gratuito e informativo. Procuro mantê-lo correto e no ar, mas não garanto funcionamento sem interrupções nem ausência de erros. As informações não substituem uma avaliação do seu caso antes de contratar.</p>
        <p>Na medida permitida pela lei, não respondo por danos causados por uso indevido do site, por páginas de terceiros ou por falhas de internet, energia ou hospedagem fora do meu controle.</p>
        <p>Nada nestes termos afasta responsabilidade que a lei não permite afastar, como a decorrente de dolo, nem reduz os direitos do consumidor ou os direitos previstos na LGPD.</p>
      </>
    ),
  },
  {
    id: "dados",
    title: "Dados pessoais",
    body: <p>O tratamento dos dados enviados pelo formulário está descrito na <Link href="/privacidade">Política de Privacidade</Link>.</p>,
  },
  {
    id: "alteracoes",
    title: "Alterações destes termos",
    body: <p>Estes termos podem ser atualizados. A data e a versão no topo indicam o texto em vigor, que vale dali para a frente e não altera contratos já firmados. Se uma parte for considerada inválida, as demais continuam valendo.</p>,
  },
  {
    id: "lei-e-foro",
    title: "Lei aplicável e foro",
    body: (
      <>
        <p>Aplicam-se as leis brasileiras. Antes de um processo, procure resolver pelo formulário: a maioria das questões se resolve com uma conversa. Isso não impede ninguém de ir à Justiça.</p>
        <p>Fica eleito o foro da comarca responsável por {COMPANY.place}, sem prejuízo do direito do consumidor de usar o foro do próprio domicílio e das demais regras de competência previstas em lei.</p>
      </>
    ),
  },
];

export function Terms() {
  return <DocPage route="/termos" title="Termos de Uso do Site" intro={`Condições para usar o site da ${COMPANY.brand}.`} items={ITEMS} />;
}
