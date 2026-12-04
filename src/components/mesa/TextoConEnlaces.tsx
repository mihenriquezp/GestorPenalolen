/** Muestra un texto respetando saltos de línea y convirtiendo las direcciones web en enlaces cortos. */
export function TextoConEnlaces({ texto }: { texto: string }) {
  const partes = texto.split(/(https?:\/\/\S+)/g);
  return (
    <span className="whitespace-pre-line break-words">
      {partes.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="font-medium text-marca-500 underline">
            {p.includes("mail.google.com") ? "Abrir correo ↗" : "Abrir enlace ↗"}
          </a>
        ) : (
          p
        ),
      )}
    </span>
  );
}
