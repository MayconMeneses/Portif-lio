import { withBase } from "../lib/base";
import { COMPANY } from "../data/company";

/** Foto do dono numa moldura lisa. Sem efeito: o único gesto da abertura é a cena do notebook logo abaixo. */
export function PhotoFrame() {
  return (
    <div className="photo-frame">
      <img
        src={withBase("/img/maycon-720.webp")}
        srcSet={`${withBase("/img/maycon-480.webp")} 480w, ${withBase("/img/maycon-720.webp")} 720w`}
        sizes="272px"
        width={720}
        height={900}
        alt={`${COMPANY.name}, de terno azul-marinho e braços cruzados, em frente a um monitor com código`}
        fetchPriority="high"
      />
    </div>
  );
}
